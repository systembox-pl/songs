import { NextResponse } from "next/server"
import { SONG_MAX_BYTES, saveSong, songKeyOk } from "@/lib/songs"
import { origin } from "@/lib/server"
import Stripe from "stripe"
import { sendEmail, songReady } from "@/lib/email"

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
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Dodaj plik MP3." }, { status: 400 })
  if (file.size > SONG_MAX_BYTES) return NextResponse.json({ error: "Plik MP3 ma ponad 4 MB – skompresuj go (np. 128 kb/s)." }, { status: 400 })
  const buf = await file.arrayBuffer()
  const head = new Uint8Array(buf.slice(0, 3))
  const isMp3 = (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)
  if (!isMp3) return NextResponse.json({ error: "To nie wygląda na plik MP3." }, { status: 400 })
  const meta = await saveSong({ order, forD, fromD, lyrics, mp3: buf })
  const url = `${origin(req)}/piosenka/${meta.code}`

  // E-mail „piosenka gotowa” do klienta (adres z sesji Stripe tego zamówienia)
  let emailed = ""
  let emailError = ""
  if (form.get("notify") === "1") {
    const sid = clean(form.get("s"), 200)
    try {
      if (!process.env.STRIPE_SECRET_KEY || !/^cs_[A-Za-z0-9_]+$/.test(sid)) throw new Error("brak sesji Stripe w linku – otwórz link z nowego powiadomienia na Telegramie")
      const s = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(sid)
      if (s.metadata?.order !== order || s.payment_status !== "paid") throw new Error("sesja Stripe nie pasuje do zamówienia")
      const to = s.customer_details?.email ?? s.customer_email ?? ""
      if (!to) throw new Error("brak e-maila klienta w Stripe")
      const mail = songReady({ buyer: s.metadata?.buyer || undefined, forD, fromD, kidM: s.metadata?.kid || undefined, url })
      const ok = await sendEmail({ to, ...mail, idempotencyKey: `song-ready/${order}/${meta.updated}` })
      if (!ok) throw new Error("Resend nie przyjął wiadomości (szczegóły w logach Vercela: [email])")
      emailed = to
    } catch (e) {
      emailError = (e as Error).message
    }
  }
  return NextResponse.json({ url, code: meta.code, emailed, emailError })
}
