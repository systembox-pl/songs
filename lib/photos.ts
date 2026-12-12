import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import Stripe from "stripe"
import { getLedger, orderKeyOk } from "./orders"

export const MAX_PHOTOS = 10 // limit roboczy – do potwierdzenia biznesowego
export const MAX_BYTES = 4 * 1024 * 1024 // limit treści żądania funkcji Vercel ≈ 4,5 MB

/**
 * Dostęp klienta do zdjęć zamówienia z teledyskiem.
 * ?o=BS-…&k=… – bezpieczny link zamówienia (strona pozakupowa, e-mail); zamówienie musi mieć teledysk w rejestrze.
 * ?s=cs_… – stary link z sesji Stripe (maile do 12.12) – sesja opłacona, z teledyskiem; zdjęcia trafiają do zamówienia pierwotnego.
 */
export async function photoAccess(q: URLSearchParams): Promise<{ order: string; kid: string } | null> {
  const o = q.get("o")
  if (o) {
    if (!orderKeyOk(o, q.get("k"))) return null
    const l = await getLedger(o)
    return l && l.items.includes("video") ? { order: l.order, kid: l.kidM } : null
  }
  const sessionId = q.get("s")
  if (!process.env.STRIPE_SECRET_KEY || !sessionId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null
  try {
    const s = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(sessionId)
    const m = s.metadata ?? {}
    const items = (m.items ?? "").split(",")
    if (s.payment_status !== "paid") return null
    const order = m.parent || (m.order?.startsWith("BD-") && m.lead ? m.lead : m.order) || ""
    if (!/^BS-[A-Z0-9]{5,16}$/.test(order)) return null
    const l = await getLedger(order)
    const hasVideo = l ? l.items.includes("video") : items.includes("video") || items.includes("pakiet")
    return hasVideo ? { order, kid: l?.kidM ?? m.kid ?? "" } : null
  } catch {
    return null
  }
}

/** Kolejność zdjęć (ustawia klient) – osobny plik w folderze zamówienia. */
export const ORDER_FILE = "_kolejnosc.json"
export const isPhoto = (pathname: string) => !pathname.endsWith(".json")

const secret = () => process.env.BLOB_READ_WRITE_TOKEN ?? process.env.STRIPE_WEBHOOK_SECRET ?? ""

/** Klucz do podglądu zdjęć zamówienia dla obsługi (link z Telegrama). */
export const adminKey = (order: string) => createHmac("sha256", secret()).update(`zdjecia:${order}`).digest("hex").slice(0, 32)

export function adminOk(order: string | null, key: string | null) {
  if (!order || !key || !secret() || !/^B[SD]-[A-Z0-9]{5,16}$/.test(order)) return false
  const a = Buffer.from(adminKey(order))
  const b = Buffer.from(key)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const folder = (order: string) => `zdjecia/${order}/`
