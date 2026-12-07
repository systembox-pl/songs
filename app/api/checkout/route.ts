import { NextResponse } from "next/server"
import Stripe from "stripe"
import { ITEM_NAMES, lineItems, total, type Selection } from "@/lib/catalog"
import { cleanAnswers, isProd, leadPayload, newId, origin, postWebhook, validLead } from "@/lib/server"
import { genitive } from "@/lib/quiz"

export const runtime = "nodejs"

const stripe = () => (process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null)

// „Zamawiam i płacę” → sesja Stripe Checkout (PLN; BLIK, P24, karta, Apple/Google Pay – według metod włączonych w panelu Stripe).
export async function POST(req: Request) {
  let body: { answers?: unknown; sel?: Partial<Selection>; leadId?: unknown; extra?: unknown; consent?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const a = cleanAnswers(body.answers)
  if (validLead(a)) return NextResponse.json({ error: "lead" }, { status: 400 })
  const extra = body.extra === true // dokupienie dodatku na stronie podziękowania (bez piosenki)
  if (!extra && body.consent !== true) return NextResponse.json({ error: "consent" }, { status: 400 })

  const sel: Selection = { pakiet: !!body.sel?.pakiet, video: !!body.sel?.video, tale: !!body.sel?.tale, pendrive: !!body.sel?.pendrive }
  const items = lineItems(sel, !extra)
  if (!items.length) return NextResponse.json({ error: "empty" }, { status: 400 })
  const leadId = typeof body.leadId === "string" && /^BS-[A-Z0-9]{5,16}$/.test(body.leadId) ? body.leadId : newId()
  const orderId = extra ? newId("BD") : leadId
  const kidGen = genitive(a.name, a.sex)
  const base = origin(req)

  await postWebhook(process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL, leadPayload(leadId, a, { status: "checkout", order: orderId, items: items.map((i) => i.key), total: total(items) }))

  const s = stripe()
  if (!s) {
    // Bez klucza Stripe: w podglądach przechodzimy dalej w trybie testowym, w produkcji – błąd.
    if (isProd()) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 })
    return NextResponse.json({ url: `${base}/dziekujemy?test=1&order=${orderId}` })
  }

  try {
    const session = await s.checkout.sessions.create({
      mode: "payment",
      locale: "pl",
      customer_email: a.email,
      line_items: items.map((i) => ({
        quantity: 1,
        price_data: {
          currency: "pln",
          unit_amount: Math.round(i.price * 100),
          product_data: { name: i.key === "song" || i.key === "pakiet" ? `${ITEM_NAMES[i.key]} dla ${kidGen}` : ITEM_NAMES[i.key] },
        },
      })),
      allow_promotion_codes: true,
      ...(sel.pendrive ? { shipping_address_collection: { allowed_countries: ["PL"] }, phone_number_collection: { enabled: false } } : {}),
      metadata: { order: orderId, lead: leadId, kid: a.name.slice(0, 100), items: items.map((i) => i.key).join(",") },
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
    })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
