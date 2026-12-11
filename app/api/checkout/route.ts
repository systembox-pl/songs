import { NextResponse, after } from "next/server"
import { eventId, net, purchaseValue, reqUser, sendMeta, testCode } from "@/lib/meta"
import Stripe from "stripe"
import { lineItems, total, type Selection } from "@/lib/catalog"
import { cleanAnswers, isProd, leadPayload, newId, origin, postWebhook, validLead } from "@/lib/server"
import { forms, joinPl, kidNames, taleTitle } from "@/lib/quiz"

export const runtime = "nodejs"

const stripe = () => (process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null)

/** Druga piosenka za 37 zł – tylko gdy wskazana sesja Stripe jest opłacona, zawiera piosenkę i ma ten sam e-mail (do 60 dni). */
async function secondSongOk(s: Stripe | null, sessionId: unknown, email: string): Promise<boolean> {
  if (!s || typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false
  try {
    const prev = await s.checkout.sessions.retrieve(sessionId)
    const items = (prev.metadata?.items ?? "").split(",")
    const sameEmail = (prev.customer_details?.email ?? prev.customer_email ?? "").toLowerCase() === email.toLowerCase()
    const fresh = Date.now() / 1000 - prev.created < 60 * 24 * 3600
    return prev.payment_status === "paid" && (items.includes("song") || items.includes("pakiet")) && sameEmail && fresh
  } catch {
    return false
  }
}

// „Zamawiam i płacę” → sesja Stripe Checkout (PLN; BLIK, P24, karta, Apple/Google Pay – według metod włączonych w panelu Stripe).
// Bez checkboxa zgody na stronie (decyzja Jerzego 7.12) – informacja o braku odstąpienia jest w regulaminie i FAQ.
export async function POST(req: Request) {
  let body: { answers?: unknown; sel?: Partial<Selection>; leadId?: unknown; extra?: unknown; secondOf?: unknown; eventId?: unknown; url?: unknown; fbc?: unknown; fbp?: unknown; test?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const a = cleanAnswers(body.answers)
  if (validLead(a)) return NextResponse.json({ error: "lead" }, { status: 400 })
  const extra = body.extra === true // dokupienie dodatku na stronie podziękowania (bez piosenki)

  const s = stripe()
  const sel: Selection = { pakiet: !!body.sel?.pakiet, video: !!body.sel?.video, tale: !!body.sel?.tale, pendrive: !!body.sel?.pendrive }
  const second = !extra && !sel.pakiet && (await secondSongOk(s, body.secondOf, a.email))
  const items = lineItems(sel, !extra, second)
  if (!items.length) return NextResponse.json({ error: "empty" }, { status: 400 })
  const leadId = typeof body.leadId === "string" && /^BS-[A-Z0-9]{5,16}$/.test(body.leadId) ? body.leadId : newId()
  const orderId = extra ? newId("BD") : leadId
  const f = forms(a)
  const forWhom = f.D ? `dla ${f.D}` : `– ${f.M}`
  const base = origin(req)

  // Meta: „Przejście do kasy” – wartość netto produktów (bez wysyłki)
  const mu = reqUser(req, body)
  const productsGross = items.filter((i) => i.key !== "shipping").reduce((sum, i) => sum + i.price, 0)
  const pageUrl = typeof body.url === "string" ? body.url.slice(0, 500) : `${base}/zamowienie`
  after(() =>
    sendMeta({
      name: "InitiateCheckout",
      id: eventId(body.eventId, `checkout_${orderId}`),
      url: pageUrl,
      user: { ...mu, email: a.email, phone: a.phone, firstName: a.buyer, externalId: leadId },
      test: testCode(body.test),
      custom: { value: net(productsGross), currency: "PLN", content_ids: items.filter((i) => i.key !== "shipping").map((i) => i.key), content_type: "product", num_items: items.filter((i) => i.key !== "shipping").length },
    }),
  )

  await postWebhook(process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL, leadPayload(leadId, a, { status: "checkout", order: orderId, items: items.map((i) => i.key), total: total(items), second_song: second }))

  if (!s) {
    // Bez klucza Stripe: w podglądach przechodzimy dalej w trybie testowym, w produkcji – błąd.
    if (isProd()) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 })
    return NextResponse.json({ url: `${base}/dziekujemy?test=1&order=${orderId}` })
  }

  const NAMES: Record<string, string> = {
    song: `Piosenka ${forWhom}${second ? " (druga piosenka)" : ""}`,
    pakiet: `Pakiet Prezent ${forWhom}: piosenka, bajka i teledysk`,
    tale: taleTitle(f),
    video: "Teledysk z Waszymi zdjęciami",
    pendrive: "Pendrive ze wszystkim, co zamówisz",
    shipping: "Wysyłka pendrive’a",
  }

  try {
    const session = await s.checkout.sessions.create({
      mode: "payment",
      locale: "pl",
      customer_email: a.email,
      line_items: items.map((i) => ({
        quantity: 1,
        price_data: { currency: "pln", unit_amount: Math.round(i.price * 100), product_data: { name: NAMES[i.key] } },
      })),
      allow_promotion_codes: true,
      ...(sel.pendrive ? { shipping_address_collection: { allowed_countries: ["PL"] } } : {}),
      metadata: {
        order: orderId,
        lead: leadId,
        kid: joinPl(kidNames(a)).slice(0, 200),
        kidD: (f.D ?? "").slice(0, 200), // do e-maila: „dla Adama”
        fromD: (f.fromD ?? "").slice(0, 60), // do strony piosenki: „od Mamy”
        items: items.map((i) => i.key).join(","),
        second: second ? "1" : "0",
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
      success_url: `${base}/dziekujemy?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: extra ? `${base}/dziekujemy?order=${leadId}` : `${base}/zamowienie`,
    })
    return NextResponse.json({ url: session.url })
  } catch (e) {
    console.error("[checkout]", (e as Error).message)
    return NextResponse.json({ error: "stripe" }, { status: 502 })
  }
}

// Strona podziękowania: czy sesja jest opłacona i co kupiono.
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("session_id") ?? ""
  const s = stripe()
  if (!s || !/^cs_[A-Za-z0-9_]+$/.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 })
  try {
    const session = await s.checkout.sessions.retrieve(id)
    return NextResponse.json({
      paid: session.payment_status === "paid",
      order: session.metadata?.order ?? "",
      items: (session.metadata?.items ?? "").split(",").filter(Boolean),
      total: (session.amount_total ?? 0) / 100,
      value: purchaseValue(session),
    })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
