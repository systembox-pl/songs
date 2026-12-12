import { NextResponse, after } from "next/server"
import { createHash } from "node:crypto"
import Stripe from "stripe"
import { ITEM_NAMES, PRICES, getPackage, type ItemKey } from "@/lib/catalog"
import { addonsPrice, offersFor, singleAddons, type Offer, type OfferId } from "@/lib/offers"
import { getLedger, orderKey, orderKeyOk, owned } from "@/lib/orders"
import { eventId, net, reqUser, sendMeta, testCode } from "@/lib/meta"
import { origin } from "@/lib/server"
import { get, put } from "@vercel/blob"
import { currentMarket, getMarket } from "@/lib/markets"

export const runtime = "nodejs"

/*
 * Dodatkowy zakup po opłaconym zamówieniu (strona pozakupowa).
 * Przeglądarka wysyła tylko: zamówienie + klucz, identyfikator oferty, wybrane dodatki, dane kolejnej bajki.
 * Kwotę liczy serwer z rejestru zamówienia (lib/offers.ts) – z uwzględnieniem tego, co klient już ma.
 * Zamówienie zmienia się dopiero po potwierdzeniu płatności przez webhook Stripe.
 */
const OFFERS: OfferId[] = ["upgrade_gift", "upgrade_premium", "first_tale", "next_tale", "addons"]
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "")

export async function POST(req: Request) {
  let b: { o?: unknown; k?: unknown; embedded?: unknown; offer?: unknown; addons?: unknown; tale?: { who?: unknown; name?: unknown; sex?: unknown; age?: unknown; theme?: unknown }; eventId?: unknown; url?: unknown; fbc?: unknown; fbp?: unknown; test?: unknown }
  try {
    b = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const order = typeof b.o === "string" ? b.o : ""
  if (!orderKeyOk(order, typeof b.k === "string" ? b.k : "")) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  const offerId = OFFERS.find((x) => x === b.offer)
  const embedded = b.embedded === true && !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  if (!offerId) return NextResponse.json({ error: "offer" }, { status: 400 })
  const l = await getLedger(order)
  if (!l || !l.txs.length) return NextResponse.json({ error: "order" }, { status: 404 })
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 })

  // oferta musi być dostępna dla AKTUALNEJ zawartości zamówienia
  const state = owned(l)
  let offer: Offer | undefined = offersFor(state).find((x) => x.id === offerId)
  let prices: Partial<Record<ItemKey, number>> = {}
  let tale: { who: "same" | "other"; name: string; sex: string; age: string; theme: string } | null = null
  if (offerId === "addons") {
    const allowed = singleAddons(state)
    const picked = (Array.isArray(b.addons) ? b.addons : []).filter((k): k is ItemKey => allowed.includes(k as ItemKey))
    if (!picked.length) return NextResponse.json({ error: "empty" }, { status: 400 })
    offer = { id: "addons", purchaseType: "individual_addon", price: addonsPrice(picked), adds: picked }
    prices = Object.fromEntries(picked.map((k) => [k, PRICES[k as keyof typeof PRICES]]))
  }
  if (!offer) return NextResponse.json({ error: "unavailable" }, { status: 409 })
  if (offerId === "first_tale") prices = { tale: offer.price }
  if (offerId === "next_tale") {
    const who = b.tale?.who === "other" ? "other" : "same"
    const name = who === "same" ? (l.kidM || clean(b.tale?.name, 60)) : clean(b.tale?.name, 60)
    if (!name) return NextResponse.json({ error: "tale_name" }, { status: 400 })
    tale = { who, name, sex: clean(b.tale?.sex, 20), age: clean(b.tale?.age, 10), theme: clean(b.tale?.theme, 300) }
  }

  // dane do Meta i maila z pierwotnej sesji (bez ponownego wpisywania)
  const stripe = new Stripe(key)
  let first: Stripe.Checkout.Session | null = null
  try {
    first = await stripe.checkout.sessions.retrieve(l.txs[0].id)
  } catch {
    /* bez danych dodatkowych */
  }
  const fm = first?.metadata ?? {}
  const site = origin(req)
  const forWhom = l.kidD ? ` dla ${l.kidD}` : ""
  const NAMES: Record<OfferId, string> = {
    upgrade_gift: `Rozszerzenie do pakietu „${getPackage("gift").name}”${forWhom}`,
    upgrade_premium: `Rozszerzenie do pakietu „${getPackage("premium").name}”${forWhom}`,
    first_tale: `Bajka audio${forWhom}`,
    next_tale: `Kolejna bajka audio – ${tale?.name ?? ""} w roli głównej`,
    addons: `Dodatki do piosenki${forWhom}`,
    next_song: "Kolejna piosenka",
  }
  const desc = offer.adds.length ? offer.adds.map((k) => ITEM_NAMES[k]).join(" · ") : tale?.theme ? `Motyw: ${tale.theme}` : undefined
  const pageUrl = typeof b.url === "string" ? b.url.slice(0, 500) : `${site}/dziekujemy`

  // ten sam wybór w ciągu 10 min = ta sama sesja Stripe (podwójne kliknięcie nie tworzy drugiej płatności)
  const idem = createHash("sha256")
    .update([order, offerId, offer.adds.join(","), offer.price, JSON.stringify(tale), embedded ? "e" : "h", Math.floor(Date.now() / 600_000)].join("|"))
    .digest("hex")
  const lockPath = `upsell-sesje/${idem}.json`
  try {
    const prev = await get(lockPath, { access: "private", useCache: false })
    if (prev?.statusCode === 200 && prev.stream) {
      const p = JSON.parse(await new Response(prev.stream).text()) as { id: string; url: string }
      const ps = await stripe.checkout.sessions.retrieve(p.id)
      if (ps.status === "open" && ps.ui_mode === (embedded ? "embedded_page" : "hosted_page")) return NextResponse.json({ url: ps.url, clientSecret: embedded ? ps.client_secret : null, price: offer.price })
    }
  } catch {
    /* brak blokady – tworzymy sesję */
  }
  const txOrder = `BD-${idem.slice(0, 10).toUpperCase()}`

  try {
    const session = await stripe.checkout.sessions.create({
        mode: "payment",
        locale: getMarket(l.market).stripeLocale,
        customer_email: l.email || undefined,
        line_items: [{ quantity: 1, price_data: { currency: currentMarket().currency.toLowerCase(), unit_amount: Math.round(offer.price * 100), product_data: { name: NAMES[offerId], ...(desc ? { description: desc.slice(0, 500) } : {}) } } }],
        metadata: {
          order: txOrder,
          parent: order,
          lead: l.lead,
          upsell: "1",
          lang: l.lang ?? "pl",
          market: l.market ?? "pl-PL",
          purchase_type: offer.purchaseType,
          offer: offerId,
          items: offer.adds.join(","),
          prices: JSON.stringify(prices),
          ...(tale ? { tale: JSON.stringify(tale).slice(0, 480) } : {}),
          kid: l.kidM.slice(0, 200),
          kidD: l.kidD.slice(0, 200),
          fromD: l.fromD.slice(0, 60),
          buyer: (fm.buyer ?? "").slice(0, 100),
          phone: (fm.phone ?? "").slice(0, 30),
          ip: (fm.ip ?? "").slice(0, 100),
          ua: (fm.ua ?? "").slice(0, 490),
          fbc: (typeof b.fbc === "string" ? b.fbc : fm.fbc ?? "").slice(0, 300),
          fbp: (typeof b.fbp === "string" ? b.fbp : fm.fbp ?? "").slice(0, 300),
          url: pageUrl,
          test: testCode(b.test) ?? "",
        },
        payment_intent_data: { metadata: { order: txOrder, parent: order } },
        ...(embedded
          ? { ui_mode: "embedded_page" as const, return_url: `${site}/dziekujemy?session_id={CHECKOUT_SESSION_ID}` }
          : { success_url: `${site}/dziekujemy?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${site}/dziekujemy?o=${encodeURIComponent(order)}&k=${orderKey(order)}` }),
      },
    )
    await put(lockPath, JSON.stringify({ id: session.id, url: session.url }), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true }).catch(() => null)

    const mu = reqUser(req, b)
    after(() =>
      sendMeta({
        name: "InitiateCheckout",
        id: eventId(b.eventId, `upsell_${session.id}`),
        url: pageUrl,
        user: { ...mu, email: l.email, phone: fm.phone || undefined, firstName: fm.buyer || undefined, externalId: l.lead },
        test: testCode(b.test),
        custom: { value: net(offer!.price), currency: currentMarket().currency, content_ids: [offerId], content_type: "product", content_category: "upsell", num_items: 1 },
      }),
    )
    return NextResponse.json({ url: session.url, clientSecret: embedded ? session.client_secret : null, price: offer.price })
  } catch (e) {
    console.error("[upsell]", (e as Error).message)
    return NextResponse.json({ error: "stripe" }, { status: 502 })
  }
}
