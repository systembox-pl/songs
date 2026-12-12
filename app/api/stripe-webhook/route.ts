import { NextResponse } from "next/server"
import { purchaseValue, sendMeta } from "@/lib/meta"
import { orderConfirmation, sendEmail, upsellConfirmation } from "@/lib/email"
import { optionLabel, toCode } from "@/lib/i18n"
import { getBrief, markEmail, orderKey, orderUrl, recordPayment, warsaw } from "@/lib/orders"
import Stripe from "stripe"
import { origin, postWebhook } from "@/lib/server"
import { songKey, uploadUrl } from "@/lib/songs"
import { getPackage, isPackageId, needsPhotos } from "@/lib/catalog"
import { del, get, put } from "@vercel/blob"
import { currentMarket } from "@/lib/markets"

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
    // BLIK/P24: Stripe wysyła „completed” i „async_payment_succeeded” naraz – powiadomienie „opłacone” tylko raz
    const notify = status !== "paid" || (await firstPaidNotice(s.id))
    // Rejestr zamówienia (idempotentnie, po sesji Stripe): pakiet, produkty, transakcje, termin od chwili opłacenia
    const rec = status === "paid" ? await recordPayment(stripe, s).catch((e) => (console.error("[orders]", (e as Error).message), null)) : null
    const m0 = s.metadata ?? {}
    const main = rec?.ledger.order ?? (m0.parent || (m0.order?.startsWith("BD-") && m0.lead ? m0.lead : m0.order) || "")
    const paidAt = rec ? new Date(rec.tx.paidAt) : status === "paid" ? new Date(event.created * 1000) : null
    const deliverBy = rec && rec.tx.type !== "package_upgrade" && rec.tx.type !== "individual_addon" && rec.tx.type !== "additional_story" ? new Date(rec.ledger.deliverBy) : null
    const itemsAll = (m0.items ?? "").split(",").filter(Boolean)
    const pkgId = rec?.ledger.package ?? m0.package ?? ""
    const purchaseType = rec?.tx.type ?? (m0.upsell === "1" ? m0.purchase_type : m0.second === "1" ? "additional_song" : "initial_order")
    const base = origin(req)
    // pełna personalizacja (z chwili płatności) – tylko dla zamówienia piosenki, nie dla dokupień
    const brief = status === "paid" && m0.upsell !== "1" && m0.order ? await getBrief(m0.order) : null
    const ok = !notify || await postWebhook(process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL, {
      status,
      order: m0.order ?? "",
      main_order: main,
      purchase_type: purchaseType,
      lang: rec?.ledger.lang ?? m0.lang ?? "pl",
      market: rec?.ledger.market ?? m0.market ?? "pl-PL",
      offer: m0.offer ?? "",
      duplicate: rec?.tx.duplicate ?? false,
      id: m0.lead ?? "",
      kid: m0.kid ?? "",
      package: pkgId,
      package_name: isPackageId(pkgId) ? getPackage(pkgId).name : "",
      items: itemsAll,
      tale: m0.tale ? ((t) => ({ ...t, sex: t.sex ? optionLabel("sex", toCode("sex", t.sex), "pl") : "" }))(JSON.parse(m0.tale)) : null,
      summary: brief ? brief.lines.map(([k, v]) => `${k}: ${v}`).join(" | ") : "",
      total: (s.amount_total ?? 0) / 100,
      currency: s.currency,
      paid_at: paidAt?.toISOString() ?? "",
      deliver_by: deliverBy?.toISOString() ?? "",
      deliver_by_pl: deliverBy ? warsaw(deliverBy) : "",
      needs_photos: needsPhotos(rec?.ledger.items ?? itemsAll),
      email: s.customer_details?.email ?? s.customer_email ?? "",
      stripe_session: s.id,
      payment_intent: typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? ""),
      shipping: shipping ? { name: shipping.name, ...shipping.address } : null,
      livemode: event.livemode,
      // obsługa: podgląd całego zamówienia (pakiety, dokupienia, bajki, zdjęcia, terminy)
      admin_url: status === "paid" && main ? `${base}/obsluga/zamowienie?o=${encodeURIComponent(main)}&k=${songKey(main)}` : "",
      // link dla obsługi: wgranie gotowej piosenki (+ dodatków) → strona /piosenka/[kod] głównego zamówienia
      song_upload_url:
        status === "paid" && main
          ? `${uploadUrl(base, main)}&d=${encodeURIComponent(rec?.ledger.kidD ?? m0.kidD ?? "")}&f=${encodeURIComponent(rec?.ledger.fromD ?? m0.fromD ?? "")}&s=${encodeURIComponent(rec?.ledger.txs[0]?.id ?? s.id)}${pkgId ? `&p=${encodeURIComponent(pkgId)}` : ""}`
          : "",
    })
    // E-mail do klienta (Resend; Idempotency-Key = sesja Stripe → ponowiony webhook nie wyśle drugiego)
    if (status === "paid") {
      const m = m0
      const to = s.customer_details?.email ?? s.customer_email ?? ""
      let site = "https://bambisong.com"
      try {
        if (m.url) site = new URL(m.url).origin
      } catch {
        /* ignore */
      }
      const link = main && rec ? orderUrl(site, main) : undefined
      const photosUrl = link ? `${site}/zdjecia?o=${encodeURIComponent(main)}&k=${orderKey(main)}` : `${site}/zdjecia?s=${encodeURIComponent(s.id)}`
      const mail =
        m.upsell === "1" && rec
          ? upsellConfirmation({
              order: main,
              kidD: rec.ledger.kidD || undefined,
              type: rec.tx.type,
              added: rec.tx.items,
              tale: rec.tx.type === "additional_story" ? rec.ledger.tales.find((t) => t.tx === s.id) : undefined,
              amount: rec.tx.amount,
              packageName: getPackage(rec.ledger.package).name,
              contents: rec.ledger.items,
              photosUrl: rec.tx.items.includes("video") ? photosUrl : undefined,
              orderUrl: link,
            }, rec.ledger.lang ?? "pl")
          : orderConfirmation({
              order: m.order ?? "",
              kidD: m.kidD || undefined,
              items: (m.items ?? "").split(",").filter(Boolean),
              packageName: isPackageId(m.package) ? getPackage(m.package).name : undefined,
              deliverBy: deliverBy ? warsaw(deliverBy) : undefined,
              total: (s.amount_total ?? 0) / 100,
              photosUrl,
              orderUrl: link,
            }, rec?.ledger.lang ?? "pl")
      const sent = await sendEmail({ to, ...mail, idempotencyKey: `order-paid/${s.id}` })
      if (rec?.isNew) await markEmail(main, s.id, sent).catch(() => null)
    }
    // Meta: „Zakup” – tylko opłacone; ten sam identyfikator co piksel na stronie podziękowania (purchase_<sesja>)
    if (status === "paid") {
      const m = s.metadata ?? {}
      const fullName = (shipping?.name ?? "").trim().split(/\s+/)
      await sendMeta({
        name: "Purchase",
        id: `purchase_${s.id}`,
        time: s.created,
        test: m.test || undefined,
        url: m.url || undefined,
        user: {
          email: s.customer_details?.email ?? s.customer_email ?? undefined,
          phone: m.phone || s.customer_details?.phone || undefined,
          firstName: m.buyer || fullName[0],
          lastName: fullName.length > 1 ? fullName[fullName.length - 1] : undefined,
          city: shipping?.address?.city ?? undefined,
          zip: shipping?.address?.postal_code ?? undefined,
          externalId: m.lead || undefined,
          ip: m.ip || undefined,
          ua: m.ua || undefined,
          fbc: m.fbc || undefined,
          fbp: m.fbp || undefined,
        },
        custom: {
          value: purchaseValue(s),
          currency: currentMarket().currency,
          content_ids: m.upsell === "1" && m.offer ? [m.offer] : m.package ? [m.package] : (m.items ?? "").split(",").filter((k) => k && k !== "shipping"),
          content_type: "product",
          content_category: m.upsell === "1" ? "upsell" : m.second === "1" ? "additional_song" : "initial_order",
          order_id: m.order || undefined,
        },
      })
    }
    // Gdy nie da się przekazać dalej, Stripe ponowi próbę (do 3 dni).
    if (!ok && (process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL)) return NextResponse.json({ error: "forward_failed" }, { status: 502 })
    if (!ok) {
      console.warn(`[stripe] ${status} ${s.metadata?.order}: n8n nie przyjął powiadomienia`)
      // zdejmij znacznik, żeby drugie zdarzenie Stripe (albo ręczne Resend) mogło jeszcze wysłać powiadomienie
      if (status === "paid") await del(`powiadomienia/oplacone/${s.id}.json`).catch(() => null)
    }
  }
  return NextResponse.json({ received: true })
}

/**
 * Znacznik „powiadomienie o opłaceniu wysłane” w Vercel Blob (zapis bez nadpisywania = blokada przy dwóch równoczesnych zdarzeniach).
 * Starszy niż 10 min nie blokuje – ręczne „Resend” w Stripe dalej wysyła powiadomienie (np. ponowny link do wgrania piosenki).
 */
async function firstPaidNotice(sessionId: string): Promise<boolean> {
  const path = `powiadomienia/oplacone/${sessionId}.json`
  const body = JSON.stringify({ at: Date.now() })
  try {
    await put(path, body, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: false })
    return true
  } catch {
    try {
      const r = await get(path, { access: "private", useCache: false })
      const at = r?.stream ? (JSON.parse(await new Response(r.stream).text()).at as number) : 0
      if (Date.now() - at < 10 * 60 * 1000) return false
      await put(path, body, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true })
      return true
    } catch {
      return true // w razie problemu z zapisem lepiej dubel niż brak powiadomienia
    }
  }
}
