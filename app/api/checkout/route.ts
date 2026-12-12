import { NextResponse, after } from "next/server"
import { eventId, net, purchaseValue, reqUser, sendMeta, testCode } from "@/lib/meta"
import Stripe from "stripe"
import { ITEM_NAMES, PRICES, getPackage, isPackageId, lineItems, packageLine, total, type Selection } from "@/lib/catalog"
import { cleanAnswers, isProd, leadPayload, newId, origin, postWebhook, validLead } from "@/lib/server"
import { forms, joinPl, kidNames, taleTitle, val } from "@/lib/quiz"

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
  let body: { answers?: unknown; package?: unknown; add?: unknown; sel?: Partial<Selection>; leadId?: unknown; extra?: unknown; secondOf?: unknown; eventId?: unknown; url?: unknown; fbc?: unknown; fbp?: unknown; test?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const a = cleanAnswers(body.answers)
  if (validLead(a)) return NextResponse.json({ error: "lead" }, { status: 400 })
  const extra = body.extra === true // dokupienie dodatku na stronie podziękowania (bez piosenki)

  const s = stripe()
  // Koszyk: klient wybiera pakiet (basic/gift/premium) – cenę bierzemy z konfiguracji, nie z przeglądarki.
  // Dokupienie dodatku po zakupie (extra) – dotychczasowe pozycje z `sel`.
  if (!extra && !isPackageId(body.package)) return NextResponse.json({ error: "package" }, { status: 400 })
  const pkgId = !extra && isPackageId(body.package) ? body.package : null
  const sel: Selection = { pakiet: false, video: !!body.sel?.video, tale: !!body.sel?.tale, pendrive: !!body.sel?.pendrive }
  const secondOrder = pkgId === "basic" ? await secondSongOk(s, body.secondOf, a.email) : false
  const second = secondOrder !== false
  const pkg = pkgId ? packageLine(pkgId, second) : null
  // dokupki po zakupie: lista produktów z cennika (cena z serwera)
  const ADDABLE = ["version2", "video", "poster", "card", "lyrics", "tale"] as const
  const add = Array.isArray(body.add) ? ADDABLE.filter((k) => (body.add as unknown[]).includes(k)) : []
  const items: { key: string; price: number }[] = pkg
    ? [{ key: pkg.key, price: pkg.price }]
    : [...add.map((k) => ({ key: k as string, price: PRICES[k] })), ...lineItems({ ...sel, ...(add.length ? { tale: false, video: false } : {}) }, false)]
  if (!items.length) return NextResponse.json({ error: "empty" }, { status: 400 })
  // zawartość zamówienia (do realizacji, maila, analityki): pakiet rozpisany na produkty
  const content: string[] = pkg ? [...pkg.items] : items.map((i) => i.key)
  const leadId = typeof body.leadId === "string" && /^BS-[A-Z0-9]{5,16}$/.test(body.leadId) ? body.leadId : newId()
  const orderId = extra ? newId("BD") : leadId
  const f = forms(a)
  const forWhom = f.D ? `dla ${f.D}` : `– ${f.M}`
  const base = origin(req)

  // Meta: „Przejście do kasy” – wartość netto produktów (bez wysyłki)
  const mu = reqUser(req, body)
  const productsGross = items.filter((i) => i.key !== "shipping").reduce((sum, i) => sum + i.price, 0)
  const contentIds = pkg ? [pkg.key] : items.filter((i) => i.key !== "shipping").map((i) => i.key)
  const pageUrl = typeof body.url === "string" ? body.url.slice(0, 500) : `${base}/zamowienie`
  after(() =>
    sendMeta({
      name: "InitiateCheckout",
      id: eventId(body.eventId, `checkout_${orderId}`),
      url: pageUrl,
      user: { ...mu, email: a.email, phone: a.phone, firstName: a.buyer, externalId: leadId },
      test: testCode(body.test),
      custom: { value: net(productsGross), currency: "PLN", content_ids: contentIds, content_type: "product", num_items: contentIds.length },
    }),
  )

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
      locale: "pl",
      customer_email: a.email,
      line_items: items.map((i) => ({
        quantity: 1,
        price_data: {
          currency: "pln",
          unit_amount: Math.round(i.price * 100),
          product_data: {
            name: NAMES[i.key] ?? i.key,
            ...(pkg && pkg.items.length > 1 ? { description: pkg.items.map((k) => ITEM_NAMES[k]).join(" · ").slice(0, 500) } : {}),
          },
        },
      })),
      allow_promotion_codes: true,
      ...(sel.pendrive ? { shipping_address_collection: { allowed_countries: ["PL"] } } : {}),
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
        occ: val(a.occ, a.occOther).slice(0, 80),
        style: val(a.style, a.styleOther).slice(0, 80),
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
      package: session.metadata?.package ?? "",
      items: (session.metadata?.items ?? "").split(",").filter(Boolean),
      total: (session.amount_total ?? 0) / 100,
      value: purchaseValue(session),
    })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
