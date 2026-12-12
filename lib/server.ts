import "server-only"
import { currentMarket } from "./markets"
import { randomBytes } from "node:crypto"
import { EMPTY, MAX_KIDS, MSG_MAX, emailOk, joinPl, kidNames, phoneDigits, phoneOk, summaryLines, type Answers, migrateAnswers } from "./quiz"

/*
 * Zmienne środowiskowe (Vercel → Settings → Environment Variables):
 *
 * STRIPE_SECRET_KEY      – klucz Stripe (sk_test_… w podglądach, sk_live_… w produkcji). Bez niego płatność jest wyłączona;
 *                          w podglądach (nie-produkcja) zamówienie przechodzi wtedy w trybie testowym bez płatności.
 * LEAD_WEBHOOK_URL       – adres, pod który idzie zapisany lead (np. workflow n8n). LEAD_WEBHOOK_KEY – opcjonalnie nagłówek X-SMS-KEY (workflow „Bambi Song: leady i zamówienia” używa tajnego adresu, klucz niepotrzebny).
 *                          ORDER_WEBHOOK_URL – opcjonalnie osobny adres dla informacji o rozpoczętej płatności.
 * RESEND_API_KEY – e-maile do klientów (lib/email.ts), nadawca kontakt@bambisong.com (EMAIL_FROM opcjonalnie).
 * META_PIXEL_ID, META_CAPI_TOKEN – piksel Meta (po zgodzie) i Conversions API (z serwera) – lib/meta.ts. META_TEST_EVENT_CODE – tylko do testów.
 */

export const isProd = () => process.env.VERCEL_ENV === "production"

export function newId(prefix = "BS") {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${randomBytes(2).toString("hex").toUpperCase()}`
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

/** Bezpieczne odczytanie odpowiedzi z quizu (nigdy nie ufamy przeglądarce). */
export function cleanAnswers(raw: unknown): Answers {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const a: Answers = { ...EMPTY, kids: [] }
  for (const k of Object.keys(EMPTY) as (keyof Answers)[]) {
    const v = r[k]
    if (k === "kids") {
      const list = Array.isArray(v) ? v : [{ name: r.name, sex: r.sex, age: r.age }] // starsza wersja
      a.kids = list.slice(0, MAX_KIDS).map((x) => {
        const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>
        return { name: str(o.name, 40), sex: str(o.sex, 20), age: str(o.age, 10) }
      })
    } else if (k === "likes") a.likes = Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 25).map((x) => x.slice(0, 40)) : []
    else if (k === "terms" || k === "remind") a[k] = v === true
    else (a[k] as string) = str(v, k === "message" ? MSG_MAX : k === "ritual" ? 400 : 120)
  }
  if (!a.kids.length) a.kids = [{ name: "", sex: "", age: "" }]
  // stare przeglądarki mogą wysłać polskie etykiety zamiast kodów – ujednolicamy
  return migrateAnswers(a)
}

export function validLead(a: Answers): string {
  if (!a.kids.length || a.kids.some((k) => !k.name)) return "name"
  if (!a.buyer) return "buyer"
  if (!emailOk(a.email)) return "email"
  if (!phoneOk(a.phone)) return "phone"
  if (!a.terms) return "terms"
  return ""
}

export function leadPayload(id: string, a: Answers, extra: Record<string, unknown> = {}) {
  return {
    id,
    created: new Date().toISOString(),
    kid: joinPl(kidNames(a)),
    buyer: a.buyer,
    email: a.email,
    phone: `${currentMarket().phone.prefix}${phoneDigits(a.phone)}`,
    lang: currentMarket().lang,
    market: currentMarket().id,
    consent_terms: a.terms,
    consent_reminders: a.remind,
    summary: summaryLines(a).map(([k, v]) => `${k}: ${v}`).join(" | "),
    answers: a,
    ...extra,
  }
}

export async function postWebhook(url: string | undefined, body: unknown): Promise<boolean> {
  if (!url) return false
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.LEAD_WEBHOOK_KEY ? { "X-SMS-KEY": process.env.LEAD_WEBHOOK_KEY } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
    return res.ok
  } catch {
    return false
  }
}

export function origin(req: Request) {
  const h = req.headers
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")
  return `${proto}://${host}`
}
