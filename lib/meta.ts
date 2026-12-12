import "server-only"
import { createHash } from "node:crypto"
import { PRICES } from "./catalog"
import { currentMarket, netOf } from "./markets"

/*
 * Meta Conversions API – zdarzenia wysyłane z serwera (także bez zgody cookies – decyzja Jerzego 9.12, polityka pkt 8a).
 * Zmienne (Vercel): META_PIXEL_ID (numer zbioru danych), META_CAPI_TOKEN (token dostępu),
 * opcjonalnie META_TEST_EVENT_CODE (kod z „Testuj zdarzenia” w Menedżerze zdarzeń – tylko do testów).
 * Kod testowy można też podać w adresie strony: ?test_event_code=TEST12345 – przeglądarka przekazuje go serwerowi
 * (dotyczy tylko zdarzeń tej osoby; nie jest tajny).
 * Bez tokenu (np. w podglądach) nic nie jest wysyłane.
 * Wartości zawsze netto: brutto / 1,23 (VAT 23%), PLN.
 */

export const VAT = currentMarket().vat
export const net = (gross: number) => netOf(gross)

const sha = (v: string) => createHash("sha256").update(v).digest("hex")
const norm = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "")
const h = (v: unknown) => {
  const n = norm(v)
  return n ? [sha(n)] : undefined
}
const plain = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)

export type MetaUser = {
  email?: string
  phone?: string // 9 cyfr albo z prefiksem 48
  firstName?: string
  lastName?: string
  city?: string
  zip?: string
  externalId?: string
  ip?: string
  ua?: string
  fbc?: string
  fbp?: string
}

export type MetaEvent = {
  name: "ViewContent" | "CompleteRegistration" | "InitiateCheckout" | "Purchase"
  id: string
  url?: string
  time?: number
  user: MetaUser
  test?: string
  custom?: { value?: number; currency?: string; content_ids?: string[]; content_type?: string; content_name?: string; content_category?: string; num_items?: number; order_id?: string }
}

/** IP, przeglądarka, fbc/fbp z żądania (fbc/fbp mogą też przyjść w treści żądania). */
export function reqUser(req: Request, body?: { fbc?: unknown; fbp?: unknown }): MetaUser {
  const cookies = Object.fromEntries((req.headers.get("cookie") ?? "").split(/;\s*/).filter(Boolean).map((c) => [c.split("=")[0], decodeURIComponent(c.split("=").slice(1).join("="))]))
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || undefined
  return {
    ip,
    ua: req.headers.get("user-agent") ?? undefined,
    fbc: plain(body?.fbc, 300) ?? plain(cookies._fbc, 300),
    fbp: plain(body?.fbp, 300) ?? plain(cookies._fbp, 300),
  }
}

function userData(u: MetaUser) {
  const digits = (u.phone ?? "").replace(/\D/g, "")
  const phone = digits ? (digits.length === 9 ? `48${digits}` : digits) : ""
  return {
    em: h(u.email),
    ph: phone ? [sha(phone)] : undefined,
    fn: h((u.firstName ?? "").split(/\s+/)[0]),
    ln: h(u.lastName),
    ct: h((u.city ?? "").replace(/\s+/g, "")),
    zp: h((u.zip ?? "").replace(/\s+/g, "")),
    country: [sha("pl")],
    external_id: h(u.externalId),
    client_ip_address: plain(u.ip, 100),
    client_user_agent: plain(u.ua, 500),
    fbc: plain(u.fbc, 300),
    fbp: plain(u.fbp, 300),
  }
}

export async function sendMeta(e: MetaEvent): Promise<boolean> {
  const pixel = process.env.META_PIXEL_ID
  const token = process.env.META_CAPI_TOKEN
  if (!pixel || !token) return false
  const body = {
    data: [
      {
        event_name: e.name,
        event_time: e.time ?? Math.floor(Date.now() / 1000),
        event_id: e.id,
        action_source: "website",
        event_source_url: plain(e.url, 1000),
        user_data: userData(e.user),
        custom_data: e.custom,
      },
    ],
    ...(testCode(e.test) ?? process.env.META_TEST_EVENT_CODE ? { test_event_code: testCode(e.test) ?? process.env.META_TEST_EVENT_CODE } : {}),
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) console.warn(`[meta] ${e.name} ${res.status}: ${(await res.text()).slice(0, 300)}`)
    return res.ok
  } catch (err) {
    console.warn(`[meta] ${e.name}: ${(err as Error).message}`)
    return false
  }
}

/** Identyfikator zdarzenia z przeglądarki (ten sam trafia do piksela – deduplikacja). */
/** Kod z „Testuj zdarzenia” (np. TEST57028) przekazany z przeglądarki. */
export const testCode = (v: unknown) => (typeof v === "string" && /^TEST[A-Za-z0-9]{2,20}$/.test(v) ? v : undefined)

export const eventId = (v: unknown, fallback: string) => (typeof v === "string" && /^[A-Za-z0-9_.:-]{6,80}$/.test(v) ? v : fallback)

/** Wartość zakupu dla Meta: netto, bez wysyłki, po rabatach (kwota z sesji Stripe). */
export function purchaseValue(s: { amount_total?: number | null; metadata?: Record<string, string> | null }) {
  const shipping = (s.metadata?.items ?? "").split(",").includes("shipping") ? PRICES.shipping : 0
  return net((s.amount_total ?? 0) / 100 - shipping)
}
