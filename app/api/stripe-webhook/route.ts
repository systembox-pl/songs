import { NextResponse } from "next/server"
import Stripe from "stripe"
import { postWebhook } from "@/lib/server"

export const runtime = "nodejs"

/*
 * Webhook Stripe: potwierdzenie opłacenia po stronie serwera.
 * Stripe → Developers → Webhooks → Add endpoint: https://<domena>/api/stripe-webhook
 * Zdarzenia: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed
 * Sekret podpisu (whsec_…) → Vercel: STRIPE_WEBHOOK_SECRET.
 * Opłacone zamówienie idzie na ORDER_WEBHOOK_URL (albo LEAD_WEBHOOK_URL) ze statusem "paid".
 */
export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!key || !secret) return NextResponse.json({ error: "not_configured" }, { status: 503 })

  const stripe = new Stripe(key)
  const raw = await req.text()
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(raw, req.headers.get("stripe-signature") ?? "", secret)
  } catch {
    return NextResponse.json({ error: "bad_signature" }, { status: 400 })
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded" || event.type === "checkout.session.async_payment_failed") {
    const s = event.data.object as Stripe.Checkout.Session
    const status = event.type === "checkout.session.async_payment_failed" ? "payment_failed" : s.payment_status === "paid" ? "paid" : "payment_pending"
    // Nowsze wersje API: collected_information.shipping_details; starsze (np. 2024-06-20): shipping_details
    const legacy = (s as unknown as { shipping_details?: { name?: string; address?: Stripe.Address } | null }).shipping_details
    const shipping = s.collected_information?.shipping_details ?? legacy ?? null
    const ok = await postWebhook(process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL, {
      status,
      order: s.metadata?.order ?? "",
      id: s.metadata?.lead ?? "",
      kid: s.metadata?.kid ?? "",
      items: (s.metadata?.items ?? "").split(",").filter(Boolean),
      total: (s.amount_total ?? 0) / 100,
      currency: s.currency,
      email: s.customer_details?.email ?? s.customer_email ?? "",
      stripe_session: s.id,
      payment_intent: typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? ""),
      shipping: shipping ? { name: shipping.name, ...shipping.address } : null,
      livemode: event.livemode,
    })
    // Gdy nie da się przekazać dalej, Stripe ponowi próbę (do 3 dni).
    if (!ok && (process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL)) return NextResponse.json({ error: "forward_failed" }, { status: 502 })
    if (!ok) console.warn(`[stripe] ${status} ${s.metadata?.order}: brak ORDER_WEBHOOK_URL/LEAD_WEBHOOK_URL`)
  }
  return NextResponse.json({ received: true })
}
