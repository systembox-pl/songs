import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { get, list, put } from "@vercel/blob"
import Stripe from "stripe"
import { getPackage, isPackageId, type ItemKey, type PackageId } from "./catalog"
import type { OfferId, OwnedState, PurchaseType } from "./offers"
import { currentMarket, dateTimeIn, isMarketId, type Lang, type MarketId } from "./markets"

/*
 * Rejestr zamówienia (zamiast bazy danych): prywatny Vercel Blob `zamowienia/<nr>.json`.
 * Jedno pierwotne zamówienie (BS-…) = jeden plik; każda opłacona transakcja Stripe = osobny wpis w `txs`
 * (identyfikator = sesja Checkout, więc ponowiony webhook niczego nie dubluje).
 * Zapisuje: webhook Stripe (a gdy się spóźnia – strona pozakupowa po potwierdzeniu płatności w Stripe).
 */

export type Tale = { id: string; tx: string; who: "main" | "same" | "other"; name: string; sex: string; age: string; theme: string; status: "w przygotowaniu" | "gotowa" }

export type Tx = {
  id: string // sesja Stripe Checkout
  order: string // numer transakcji (BS-… pierwotne, BD-… dodatkowe)
  type: PurchaseType
  offer: OfferId | PackageId | ""
  items: ItemKey[] // produkty dodane tą transakcją
  amount: number // zapłacono (zł brutto)
  currency: string
  status: "paid"
  createdAt: string
  paidAt: string
  pi: string // PaymentIntent
  duplicate?: boolean // produkty już były w zamówieniu – do sprawdzenia / zwrotu przez obsługę
}

export type Ledger = {
  v: 1
  order: string
  lang?: Lang // język klienta (maile, SMS, strona) – brak = pl (zamówienia sprzed 12.12)
  market?: MarketId // rynek (waluta, VAT, płatności) – brak = pl-PL
  lead: string
  parent?: string // kolejna piosenka: zamówienie, z którego przyszła oferta
  email: string
  createdAt: string
  paidAt: string
  deliverBy: string // opłacenie + 24 h
  basePackage: PackageId
  package: PackageId
  items: ItemKey[]
  singlePaid: Partial<Record<ItemKey, number>>
  kidM: string
  kidD: string
  fromD: string
  occ: string
  style: string
  tales: Tale[]
  songs: { order: string; kid: string; amount: number; paidAt: string }[] // kolejne piosenki z tego zamówienia
  txs: Tx[]
  emails: Record<string, "sent" | "failed">
}

const ORDER_RE = /^BS-[A-Z0-9]{5,16}$/
const path = (order: string) => `zamowienia/${order}.json`
const secret = () => process.env.BLOB_READ_WRITE_TOKEN ?? process.env.STRIPE_WEBHOOK_SECRET ?? ""

/** Bezpieczny link do zamówienia (bez konta): HMAC numeru – nie da się go odgadnąć z samego numeru. */
export const orderKey = (order: string) => createHmac("sha256", secret()).update(`zamowienie:${order}`).digest("hex").slice(0, 32)
export function orderKeyOk(order: string | null, key: string | null) {
  if (!order || !key || !secret() || !ORDER_RE.test(order)) return false
  const a = Buffer.from(orderKey(order))
  const b = Buffer.from(key)
  return a.length === b.length && timingSafeEqual(a, b)
}
export const orderUrl = (site: string, order: string) => `${site}/dziekujemy?o=${encodeURIComponent(order)}&k=${orderKey(order)}`

export async function getLedger(order: string): Promise<Ledger | null> {
  if (!ORDER_RE.test(order)) return null
  try {
    const r = await get(path(order), { access: "private", useCache: false })
    if (!r || r.statusCode !== 200 || !r.stream) return null
    return JSON.parse(await new Response(r.stream).text()) as Ledger
  } catch {
    return null
  }
}

export const saveLedger = (l: Ledger) => put(path(l.order), JSON.stringify(l), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true })

export async function listLedgers(): Promise<Ledger[]> {
  const out: Ledger[] = []
  let cursor: string | undefined
  do {
    const r = await list({ prefix: "zamowienia/", cursor, limit: 1000 })
    for (const b of r.blobs) {
      const m = b.pathname.match(/zamowienia\/(BS-[A-Z0-9]+)\.json$/)
      if (m) {
        const l = await getLedger(m[1])
        if (l) out.push(l)
      }
    }
    cursor = r.hasMore ? r.cursor : undefined
  } while (cursor)
  return out
}

export const owned = (l: Ledger): OwnedState => ({ package: l.package, items: l.items, singlePaid: l.singlePaid })

/** Chwila opłacenia: utworzenie obciążenia w Stripe (nie chwila otwarcia strony). */
async function paidMoment(stripe: Stripe, s: Stripe.Checkout.Session): Promise<Date> {
  try {
    const piId = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id
    if (piId) {
      const pi = await stripe.paymentIntents.retrieve(piId, { expand: ["latest_charge"] })
      const ch = pi.latest_charge
      if (ch && typeof ch !== "string" && ch.created) return new Date(ch.created * 1000)
    }
  } catch {
    /* niżej: czas utworzenia sesji */
  }
  return new Date(s.created * 1000)
}

const uniq = <T,>(a: T[]) => a.filter((v, i) => a.indexOf(v) === i)
/** Produkty z metadanych Stripe; stary „Pakiet Prezent” (do 12.12) = piosenka + teledysk + bajka. */
const asItems = (v: string | undefined) => {
  const raw = (v ?? "").split(",").filter(Boolean)
  const out = raw.filter((k) => k !== "shipping" && k !== "pakiet" && k !== "pendrive")
  if (raw.includes("pakiet")) out.push("song", "video", "tale")
  return uniq(out) as ItemKey[]
}

/**
 * Zapis opłaconej sesji Stripe do rejestru (idempotentnie). Zwraca rejestr pierwotnego zamówienia
 * i informację, czy transakcja była nowa. Nic nie zmienia, gdy sesja nie jest opłacona.
 */
export async function recordPayment(stripe: Stripe, s: Stripe.Checkout.Session): Promise<{ ledger: Ledger; tx: Tx; isNew: boolean } | null> {
  if (s.payment_status !== "paid") return null
  const m = s.metadata ?? {}
  const parent = m.parent && ORDER_RE.test(m.parent) ? m.parent : ""
  const upsell = m.upsell === "1" && parent
  const target = upsell ? parent : m.order
  if (!target || !ORDER_RE.test(target)) return null

  const paid = await paidMoment(stripe, s)
  const amount = (s.amount_total ?? 0) / 100
  const items = asItems(m.items)
  const email = s.customer_details?.email ?? s.customer_email ?? ""
  const pi = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? "")

  let l = await getLedger(target)
  if (!l) {
    if (upsell) return null // dokupienie bez pierwotnego zamówienia w rejestrze – obsługa ręczna (Telegram)
    const pkg: PackageId = isPackageId(m.package) ? m.package : items.includes("video") && items.includes("tale") ? "premium" : "basic"
    l = {
      v: 1,
      order: target,
      lang: (m.lang as Lang) || "pl",
      market: isMarketId(m.market) ? m.market : "pl-PL",
      lead: m.lead ?? target,
      ...(m.second === "1" && m.secondOrder && ORDER_RE.test(m.secondOrder) ? { parent: m.secondOrder } : {}),
      email,
      createdAt: new Date(s.created * 1000).toISOString(),
      paidAt: paid.toISOString(),
      deliverBy: new Date(paid.getTime() + 24 * 3600 * 1000).toISOString(),
      basePackage: pkg,
      package: pkg,
      items: [],
      singlePaid: {},
      kidM: m.kid ?? "",
      kidD: m.kidD ?? "",
      fromD: m.fromD ?? "",
      occ: m.occ ?? "",
      style: m.style ?? "",
      tales: [],
      songs: [],
      txs: [],
      emails: {},
    }
  }

  const existing = l.txs.find((t) => t.id === s.id)
  if (existing) return { ledger: l, tx: existing, isNew: false }

  const type = (upsell ? m.purchase_type : m.second === "1" ? "additional_song" : "initial_order") as PurchaseType
  const offer = (upsell ? m.offer : m.package || "") as Tx["offer"]
  const dup = upsell && items.length > 0 && items.every((k) => l!.items.includes(k))
  const tx: Tx = { id: s.id, order: m.order ?? target, type, offer, items, amount, currency: s.currency ?? currentMarket().currency.toLowerCase(), status: "paid", createdAt: new Date(s.created * 1000).toISOString(), paidAt: paid.toISOString(), pi, ...(dup ? { duplicate: true } : {}) }

  if (!upsell) {
    l.items = uniq([...l.items, ...items])
  } else if (m.offer === "upgrade_gift" || m.offer === "upgrade_premium") {
    l.items = uniq([...l.items, ...getPackage(m.offer === "upgrade_gift" ? "gift" : "premium").items])
    l.package = m.offer === "upgrade_gift" ? "gift" : "premium"
  } else if (m.offer === "next_tale") {
    let t: Partial<Tale> = {}
    try {
      t = JSON.parse(m.tale || "{}")
    } catch {
      /* puste */
    }
    l.tales.push({ id: `T${l.tales.length + 2}`, tx: s.id, who: t.who === "other" ? "other" : "same", name: String(t.name ?? "").slice(0, 60), sex: String(t.sex ?? "").slice(0, 20), age: String(t.age ?? "").slice(0, 10), theme: String(t.theme ?? "").slice(0, 300), status: "w przygotowaniu" })
  } else {
    // pojedyncze dodatki i pierwsza bajka (cena jednostkowa każdej pozycji – do zaliczenia przy rozszerzeniu)
    const per: Record<string, number> = {}
    try {
      Object.assign(per, JSON.parse(m.prices || "{}"))
    } catch {
      /* puste */
    }
    for (const k of items) if (!l.items.includes(k)) l.singlePaid[k] = Number(per[k] ?? 0)
    l.items = uniq([...l.items, ...items])
  }
  // pakiet po dokupieniu pojedynczych dodatków: gdy klient ma już całą zawartość wyższego pakietu
  for (const p of ["gift", "premium"] as PackageId[]) if (getPackage(p).items.every((k) => l!.items.includes(k)) && rank(p) > rank(l.package)) l.package = p
  l.txs.push(tx)
  await saveLedger(l)

  // kolejna piosenka: dopisz do zamówienia, z którego przyszła oferta
  if (type === "additional_song" && l.parent) {
    const p = await getLedger(l.parent)
    if (p && !p.songs.some((x) => x.order === l!.order)) {
      p.songs.push({ order: l.order, kid: l.kidM, amount, paidAt: paid.toISOString() })
      await saveLedger(p)
    }
  }
  return { ledger: l, tx, isNew: true }
}

const rank = (p: PackageId) => (p === "premium" ? 2 : p === "gift" ? 1 : 0)

export async function markEmail(order: string, key: string, ok: boolean) {
  const l = await getLedger(order)
  if (!l) return
  l.emails = { ...l.emails, [key]: ok ? "sent" : "failed" }
  await saveLedger(l)
}

/** Data i godzina w strefie rynku zamówienia (nazwa historyczna – dziś PL). */
export const warsaw = (d: Date | string, opts?: Intl.DateTimeFormatOptions) => dateTimeIn(d, currentMarket(), opts)

/* ── Personalizacja zamówienia (odpowiedzi z quizu) w chwili przejścia do płatności ──
 * Zapisywana przy każdej próbie płatności (nadpisuje poprzednią) – po opłaceniu to jest wersja, za którą klient zapłacił.
 * Lead na Telegramie może być starszy (klient mógł wrócić i zmienić odpowiedzi). */
export type Brief = { savedAt: string; lang?: Lang; market?: MarketId; lines: [string, string][]; answers: unknown }
const briefPath = (order: string) => `zamowienia-dane/${order}.json`
export const saveBrief = (order: string, b: Brief) =>
  put(briefPath(order), JSON.stringify(b), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true })
export async function getBrief(order: string): Promise<Brief | null> {
  if (!ORDER_RE.test(order)) return null
  try {
    const r = await get(briefPath(order), { access: "private", useCache: false })
    if (!r || r.statusCode !== 200 || !r.stream) return null
    return JSON.parse(await new Response(r.stream).text()) as Brief
  } catch {
    return null
  }
}
