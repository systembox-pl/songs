import { NextResponse } from "next/server"
import Stripe from "stripe"
import { list } from "@vercel/blob"
import { PRICES, getPackage } from "@/lib/catalog"
import { offersFor, singleAddons } from "@/lib/offers"
import { getLedger, orderKey, orderKeyOk, owned, recordPayment, type Ledger, type Tx } from "@/lib/orders"
import { net, purchaseValue } from "@/lib/meta"
import { MAX_PHOTOS, folder } from "@/lib/photos"
import { codeForOrder, getMeta } from "@/lib/songs"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/*
 * Strona pozakupowa: stan zamówienia + oferty.
 * ?session_id=cs_… (powrót ze Stripe) – płatność potwierdzona w Stripe po stronie serwera, zapis do rejestru (idempotentnie);
 * ?o=BS-…&k=… – bezpieczny link z e-maila / po odświeżeniu.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const sid = q.get("session_id") ?? ""
  let ledger: Ledger | null = null
  let just: (Tx & { value: number; upsell: boolean }) | null = null

  if (sid) {
    if (!process.env.STRIPE_SECRET_KEY || !/^cs_[A-Za-z0-9_]+$/.test(sid)) return NextResponse.json({ state: "unknown" }, { status: 404 })
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    let s: Stripe.Checkout.Session
    try {
      s = await stripe.checkout.sessions.retrieve(sid)
    } catch {
      return NextResponse.json({ state: "unknown" }, { status: 404 })
    }
    const m = s.metadata ?? {}
    if (s.payment_status !== "paid") {
      // przekierowanie ze Stripe to nie dowód płatności (np. BLIK w toku) – strona dopyta ponownie;
      // płatność odrzucona / sesja wygasła → „failed” z możliwością ponowienia
      let failed = s.status === "expired"
      try {
        const piId = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id
        if (!failed && piId && s.status === "complete") {
          const pi = await stripe.paymentIntents.retrieve(piId)
          failed = pi.status === "canceled" || pi.status === "requires_payment_method"
        }
      } catch {
        /* zostaje „pending” */
      }
      const parent = m.upsell === "1" ? m.parent : ""
      return NextResponse.json({
        state: failed ? "failed" : "pending",
        order: m.parent || m.order || "",
        upsell: m.upsell === "1",
        retry: parent && orderKeyOk(parent, orderKey(parent)) ? `/dziekujemy?o=${encodeURIComponent(parent)}&k=${orderKey(parent)}` : "/zamowienie",
      })
    }
    const rec = await recordPayment(stripe, s).catch((e) => (console.error("[zamowienie]", (e as Error).message), null))
    if (!rec) return NextResponse.json({ state: "paid_legacy", order: m.order ?? "", total: (s.amount_total ?? 0) / 100 })
    ledger = rec.ledger
    just = { ...rec.tx, value: m.upsell === "1" ? net(rec.tx.amount) : purchaseValue(s), upsell: m.upsell === "1" }
  } else {
    const o = q.get("o")
    if (!orderKeyOk(o, q.get("k"))) return NextResponse.json({ state: "unknown" }, { status: 403 })
    ledger = await getLedger(o as string)
    if (!ledger) return NextResponse.json({ state: "unknown" }, { status: 404 })
  }

  return NextResponse.json({ state: "paid", key: orderKey(ledger.order), view: await view(ledger), just })
}

async function view(l: Ledger) {
  const code = await codeForOrder(l.order)
  const song = code ? await getMeta(code) : null
  let photos = 0
  if (l.items.includes("video")) {
    try {
      photos = (await list({ prefix: folder(l.order), limit: 100 })).blobs.filter((b) => !b.pathname.endsWith(".json")).length
    } catch {
      /* brak */
    }
  }
  const s = owned(l)
  return {
    order: l.order,
    createdAt: l.createdAt,
    paidAt: l.paidAt,
    deliverBy: l.deliverBy,
    package: l.package,
    basePackage: l.basePackage,
    packageName: getPackage(l.package).name,
    packagePrice: getPackage(l.package).price,
    items: l.items,
    kidM: l.kidM,
    kidD: l.kidD,
    fromD: l.fromD,
    total: Math.round(l.txs.reduce((sum, t) => sum + t.amount, 0) * 100) / 100,
    txs: l.txs.map((t) => ({ id: t.id.slice(-8), type: t.type, offer: t.offer, items: t.items, amount: t.amount, paidAt: t.paidAt })),
    email: l.email ? l.email.replace(/^(.{2}).*(@.*)$/, "$1…$2") : "",
    emailSent: l.txs[0] ? (l.emails[l.txs[0].id] ?? null) : null,
    songUrl: song ? `/piosenka/${song.code}` : "",
    photos: { needed: l.items.includes("video"), count: photos, max: MAX_PHOTOS },
    tales: l.tales.map((t) => ({ id: t.id, name: t.name, who: t.who, status: t.status })),
    songs: l.songs,
    isAdditionalSong: !!l.parent,
    initialSession: l.txs[0]?.id ?? "",
    offers: offersFor(s),
    singles: singleAddons(s).map((k) => ({ key: k, price: PRICES[k as keyof typeof PRICES] })),
  }
}
