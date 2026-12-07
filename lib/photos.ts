import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import Stripe from "stripe"

export const MAX_PHOTOS = 10
export const MAX_BYTES = 4 * 1024 * 1024 // limit treści żądania funkcji Vercel ≈ 4,5 MB

/** Zamówienie z teledyskiem: sesja Stripe opłacona i zawiera teledysk albo Pakiet Prezent. */
export async function videoOrder(sessionId: string | null): Promise<{ order: string; kid: string } | null> {
  if (!process.env.STRIPE_SECRET_KEY || !sessionId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null
  try {
    const s = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(sessionId)
    const items = (s.metadata?.items ?? "").split(",")
    if (s.payment_status !== "paid" || !(items.includes("video") || items.includes("pakiet"))) return null
    const order = s.metadata?.order ?? ""
    if (!/^B[SD]-[A-Z0-9]{5,16}$/.test(order)) return null
    return { order, kid: s.metadata?.kid ?? "" }
  } catch {
    return null
  }
}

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
