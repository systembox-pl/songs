import { NextResponse, after } from "next/server"
import { eventId, net, purchaseValue, reqUser, sendMeta, testCode } from "@/lib/meta"
import Stripe from "stripe"
import { ITEM_NAMES, getPackage, isPackageId, packageLine, total } from "@/lib/catalog"
import { cleanAnswers, isProd, leadPayload, newId, origin, postWebhook, validLead } from "@/lib/server"
import { forms, joinPl, kidNames, summaryLines, taleTitle } from "@/lib/quiz"
import { optionText } from "@/lib/i18n"
import { saveBrief } from "@/lib/orders"
import { currentMarket } from "@/lib/markets"

export const runtime = "nodejs"

const stripe = () => (process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null)

/** Druga piosenka za 37 zł – tylko gdy wskazana sesja Stripe jest opłacona, zawiera piosenkę i ma ten sam e-mail (do 60 dni). */
async function secondSongOk(s: Stripe | null, sessionId: unknown, email: string): Promise<string | false> {
  if (!s || typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false
  try {
    const prev = await s.checkout.sessions.retrieve(sessionId)
    const items = (prev.metadata?.items ?? "").split(",")
    const sameEmail = (prev.customer_details?.email ?? prev.customer_email ?? "").toLowerCase() === email.toLowerCase()
    const fresh = Date.now() / 1000 - prev.created < 60 * 24 * 3600
    const ok = prev.payment_status === "paid" && (items.includes("song") || items.includes("pakiet")) && sameEmail && fresh
    // zamówienie, z którego przyszła oferta (dla dokupienia: zamówienie pierwotne)
    return ok ? (prev.metadata?.secondOrder || prev.metadata?.order || "") : false
  } catch {
    return false
  }
}

// „Zamawiam i płacę” → sesja Stripe Checkout (PLN; BLIK, P24, karta, Apple/Google Pay – według metod włączonych w panelu Stripe).
// Bez checkboxa zgody na stronie (decyzja Jerzego 7.12) – informacja o braku odstąpienia jest w regulaminie i FAQ.
export async function POST(req: Request) {
  let body: { answers?: unknown; package?: unknown; embedded?: unknown; leadId?: unknown; secondOf?: unknown; eventId?: unknown; url?: unknown; fbc?: unknown; fbp?: unknown; test?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const a = cleanAnswers(body.answers)
  if (validLead(a)) return NextResponse.json({ error: "lead" }, { status: 400 })
  const s = stripe()
  // Koszyk: klient wybiera pakiet (basic/gift/premium) – cenę bierzemy z konfiguracji, nie z przeglądarki.
  // Dokupienia po zakupie idą przez /api/upsell (z rejestrem zamówienia) – tu tylko pierwotne zamówienie.
  if (!isPackageId(body.package)) return NextResponse.json({ error: "package" }, { status: 400 })
  const pkgId = body.package
  const secondOrder = pkgId === "basic" ? await secondSongOk(s, body.secondOf, a.email) : false
  const second = secondOrder !== false
  const pkg = packageLine(pkgId, second)
  // płatność na naszej stronie (Embedded Checkout), gdy jest klucz publiczny i przeglądarka o nią prosi
  const embedded = body.embedded === true && !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  const items: { key: string; price: number }[] = [{ key: pkg.key, price: pkg.price }]
  // zawartość zamówienia (do realizacji, maila, analityki): pakiet rozpisany na produkty
  const content: string[] = [...pkg.items]
  const leadId = typeof body.leadId === "string" && /^BS-[A-Z0-9]{5,16}$/.test(body.leadId) ? body.leadId : newId()
  const orderId = leadId
  const f = forms(a)
  const forWhom = f.D ? `dla ${f.D}` : `– ${f.M}`
  const base = origin(req)

  // Meta: „Przejście do kasy” – wartość netto produktów (bez wysyłki)
  const mu = reqUser(req, body)
  const productsGross = items.filter((i) => i.key !== "shipping").reduce((sum, i) => sum + i.price, 0)
  const contentIds = [pkg.key]
  const pageUrl = typeof body.url === "string" ? body.url.slice(0, 500) : `${base}/zamowienie`
  after(() =>
    sendMeta({
      name: "InitiateCheckout",
      id: eventId(body.eventId, `checkout_${orderId}`),
      url: pageUrl,
      user: { ...mu, email: a.email, phone: a.phone, firstName: a.buyer, externalId: leadId },
      test: testCode(body.test),
      custom: { value: net(productsGross), currency: currentMarket().currency, content_ids: contentIds, content_type: "product", num_items: contentIds.length },
    }),
  )

  // personalizacja z chwili płatności – to ją realizujemy (lead mógł się zmienić po powrocie do pytań)
  await saveBrief(orderId, { savedAt: new Date().toISOString(), lang: currentMarket().lang, market: currentMarket().id, lines: summaryLines(a), answers: a }).catch((e) => console.error("[brief]", (e as Error).message))
  await postWebhook(process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL, leadPayload(leadId, a, { status: "checkout", order: orderId, package: pkg?.key ?? "", items: content, total: total(items), second_song: second }))

  if (!s) {
    // Bez klucza Stripe: w podglądach przechodzimy dalej w trybie testowym, w produkcji – błąd.
    if (isProd()) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 })
    return NextResponse.json({ url: `${base}/dziekujemy?test=1&order=${orderId}` })
  }

  const NAMES: Record<string, string> = {
    basic: `Piosenka ${forWhom}${second ? " (druga piosenka)" : ""}`,
    gift: `Pakiet „${getPackage("gift").name}” ${forWhom}`,
    premium: `Pakiet „${getPackage("premium").name}” ${forWhom}`,
    song: `Piosenka ${forWhom}${second ? " (druga piosenka)" : ""}`,
    pakiet: `Pakiet Prezent ${forWhom}: piosenka, bajka i teledysk`,
    tale: taleTitle(f),
    version2: `Druga wersja muzyczna piosenki ${forWhom}`,
    poster: `Plakat piosenki ${forWhom} (do druku)`,
    card: `Karta prezentowa z kodem QR ${forWhom} (do druku)`,
    lyrics: `Tekst piosenki ${forWhom} do druku (PDF)`,
    video: "Teledysk z Waszymi zdjęciami",
    pendrive: "Pendrive ze wszystkim, co zamówisz",
    shipping: "Wysyłka pendrive’a",
  }

  try {
    const session = await s.checkout.sessions.create({
      mode: "payment",
      locale: currentMarket().stripeLocale,
      customer_email: a.email,
      line_items: items.map((i) => ({
        quantity: 1,
        price_data: {
          currency: currentMarket().currency.toLowerCase(),
          unit_amount: Math.round(i.price * 100),
          product_data: {
            name: NAMES[i.key] ?? i.key,
            ...(pkg && pkg.items.length > 1 ? { description: pkg.items.map((k) => ITEM_NAMES[k]).join(" · ").slice(0, 500) } : {}),
          },
        },
      })),
      allow_promotion_codes: true,
      metadata: {
        order: orderId,
        lead: leadId,
        kid: joinPl(kidNames(a)).slice(0, 200),
        kidD: (f.D ?? "").slice(0, 200), // do e-maila: „dla Adama”
        fromD: (f.fromD ?? "").slice(0, 60), // do strony piosenki: „od Mamy”
        package: pkg?.key ?? "",
        items: [...content, ...(items.some((i) => i.key === "shipping") ? ["shipping"] : [])].filter((v, i, arr) => arr.indexOf(v) === i).join(","),
        second: second ? "1" : "0",
        ...(second && secondOrder ? { secondOrder } : {}),
        lang: currentMarket().lang,
        market: currentMarket().id,
        // dla obsługi (PL): etykiety; kody są w zapisanej personalizacji (zamowienia-dane/<nr>.json)
        occ: optionText("occ", a.occ, a.occOther, "pl").slice(0, 80),
        style: optionText("style", a.style, a.styleOther, "pl").slice(0, 80),
        // do zdarzenia „Zakup” w Meta (webhook nie zna przeglądarki klienta)
        buyer: a.buyer.slice(0, 100),
        phone: a.phone.slice(0, 30),
        ip: (mu.ip ?? "").slice(0, 100),
        ua: (mu.ua ?? "").slice(0, 490),
        fbc: (mu.fbc ?? "").slice(0, 300),
        fbp: (mu.fbp ?? "").slice(0, 300),
        url: pageUrl,
        test: testCode(body.test) ?? "",
      },
      payment_intent_data: { metadata: { order: orderId, lead: leadId } },
      ...(embedded
        ? { ui_mode: "embedded_page" as const, return_url: `${base}/dziekujemy?session_id={CHECKOUT_SESSION_ID}` }
        : { success_url: `${base}/dziekujemy?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${base}/zamowienie` }),
    })
    return NextResponse.json({ url: session.url, clientSecret: embedded ? session.client_secret : null, price: pkg.price })
  } catch (e) {
    console.error("[checkout]", (e as Error).message)
    return NextResponse.json({ error: "stripe" }, { status: 502 })
  }
}

// Koszyk: czy cena kolejnej piosenki (37 zł) przysługuje – ?drugi=<sesja>&email=… (zanim klient zobaczy kwotę w Stripe)
// Strona podziękowania (stara): czy sesja jest opłacona i co kupiono – ?session_id=…
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  if (q.has("drugi")) return NextResponse.json({ ok: (await secondSongOk(stripe(), q.get("drugi"), q.get("email") ?? "")) !== false })
  const id = q.get("session_id") ?? ""
  const s = stripe()
  if (!s || !/^cs_[A-Za-z0-9_]+$/.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 })
  try {
    const session = await s.checkout.sessions.retrieve(id)
    return NextResponse.json({
      paid: session.payment_status === "paid",
      order: session.metadata?.order ?? "",
      package: session.metadata?.package ?? "",
      items: (session.metadata?.items ?? "").split(",").filter(Boolean),
      total: (session.amount_total ?? 0) / 100,
      value: purchaseValue(session),
    })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
