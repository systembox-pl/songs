import { NextResponse } from "next/server"
import { SONG_MAX_BYTES, codeForOrder, getMeta, listExtras, saveSong, saveMeta, songKeyOk } from "@/lib/songs"
import { origin, postWebhook } from "@/lib/server"
import Stripe from "stripe"
import { sendEmail, songReady } from "@/lib/email"
import { getLedger } from "@/lib/orders"
import { fill, messages } from "@/lib/i18n"
import { getMarket } from "@/lib/markets"

export const runtime = "nodejs"

const clean = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.replace(/\s+$/g, "").slice(0, max) : "")

// Obsługa wgrywa gotową piosenkę dla zamówienia → zwraca link do strony piosenki.
export async function POST(req: Request) {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ error: "Plik jest za duży albo formularz jest niepełny (maks. 4 MB)." }, { status: 400 })
  }
  const order = clean(form.get("o"), 30)
  if (!songKeyOk(order, clean(form.get("k"), 64))) return NextResponse.json({ error: "Brak dostępu – użyj linku z Telegrama." }, { status: 403 })
  const forD = clean(form.get("forD"), 80).trim()
  const fromD = clean(form.get("fromD"), 60).trim()
  const lyrics = clean(form.get("lyrics"), 6000)
  const file = form.get("mp3")
  if (!forD) return NextResponse.json({ error: "Wpisz, dla kogo jest piosenka (np. „Oli”)." }, { status: 400 })
  const hasFile = file instanceof File && file.size > 0
  let meta
  if (hasFile) {
    if (file.size > SONG_MAX_BYTES) return NextResponse.json({ error: "Plik MP3 ma ponad 4 MB – skompresuj go (np. 128 kb/s)." }, { status: 400 })
    const buf = await file.arrayBuffer()
    const head = new Uint8Array(buf.slice(0, 3))
    const isMp3 = (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)
    if (!isMp3) return NextResponse.json({ error: "To nie wygląda na plik MP3." }, { status: 400 })
    meta = await saveSong({ order, forD, fromD, lyrics, mp3: buf })
  } else {
    // bez nowego pliku: piosenka już wgrana → zapis zmian w opisie/tekście i (opcjonalnie) wysyłka powiadomień
    const code = await codeForOrder(order)
    const prev = code ? await getMeta(code) : null
    if (!prev) return NextResponse.json({ error: "Dodaj plik MP3." }, { status: 400 })
    meta = await saveMeta({ ...prev, forD, fromD, lyrics, updated: new Date().toISOString() })
  }
  // język i rynek zamówienia (mail, SMS) – z rejestru; zamówienia sprzed 12.12: PL
  const ledger = await getLedger(order).catch(() => null)
  const url = `${origin(req)}/piosenka/${meta.code}`

  // Klient z sesji Stripe tego zamówienia (id sesji w linku z Telegrama)
  const wantMail = form.get("notify") === "1"
  const wantSms = form.get("sms") === "1"
  let session: Stripe.Checkout.Session | null = null
  let sessionError = ""
  if (wantMail || wantSms) {
    const sid = clean(form.get("s"), 200)
    try {
      if (!process.env.STRIPE_SECRET_KEY || !/^cs_[A-Za-z0-9_]+$/.test(sid)) throw new Error("brak sesji Stripe w linku – otwórz link z nowego powiadomienia na Telegramie")
      const s = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(sid)
      if ((s.metadata?.order !== order && s.metadata?.lead !== order) || s.payment_status !== "paid") throw new Error("sesja Stripe nie pasuje do zamówienia")
      session = s
    } catch (e) {
      sessionError = (e as Error).message
    }
  }

  // E-mail „piosenka gotowa” (Resend)
  let emailed = ""
  let emailError = ""
  if (wantMail) {
    try {
      if (!session) throw new Error(sessionError)
      const to = session.customer_details?.email ?? session.customer_email ?? ""
      if (!to) throw new Error("brak e-maila klienta w Stripe")
      const extras = (await listExtras(meta.code)).length > 0
      const mail = songReady({ buyer: session.metadata?.buyer || undefined, forD, fromD, kidM: session.metadata?.kid || undefined, url, extras }, ledger?.lang ?? "pl")
      const ok = await sendEmail({ to, ...mail, idempotencyKey: `song-ready/${order}/${meta.updated}` })
      if (!ok) throw new Error("Resend nie przyjął wiadomości (szczegóły w logach Vercela: [email])")
      emailed = to
    } catch (e) {
      emailError = (e as Error).message
    }
  }

  // SMS z linkiem – przez n8n (workflow Bambi → workflow „SMS: wysyłka z webhooka”, nadawca BAMBISONG); wynik przychodzi na Telegram
  let smsQueued = ""
  let smsError = ""
  const mk = getMarket(ledger?.market)
  const smsRaw = fill(messages(ledger?.lang ?? mk.lang).sms.songReady, { forD, url })
  const smsText = mk.sms.ascii ? plainSms(smsRaw) : smsRaw
  if (wantSms) {
    try {
      if (!session) throw new Error(sessionError)
      const phone = (session.metadata?.phone || session.customer_details?.phone || "").replace(/\D/g, "")
      if (!/^(48)?\d{9}$/.test(phone)) throw new Error("brak poprawnego numeru telefonu w zamówieniu")
      const ok = await postWebhook(process.env.LEAD_WEBHOOK_URL, { status: "song_ready", order, kid: forD, url, phone, sms_text: smsText, email: emailed, email_error: emailError })
      if (!ok) throw new Error("n8n nie przyjął zlecenia SMS")
      smsQueued = phone.replace(/^48/, "")
    } catch (e) {
      smsError = (e as Error).message
    }
  } else {
    // bez SMS – sama informacja na Telegram, że piosenka jest wgrana
    await postWebhook(process.env.LEAD_WEBHOOK_URL, { status: "song_ready", order, kid: forD, url, phone: "", sms_text: "", email: emailed, email_error: emailError })
  }

  return NextResponse.json({ url, code: meta.code, emailed, emailError, smsQueued, smsError })
}

/** SMS bez polskich znaków (GSM-7: 160 znaków w jednej wiadomości). */
function plainSms(t: string) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L")
}
