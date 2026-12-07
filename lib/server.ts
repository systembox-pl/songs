import "server-only"
import { randomBytes } from "node:crypto"
import { EMPTY, emailOk, phoneDigits, phoneOk, summaryLines, type Answers } from "./quiz"

/*
 * Zmienne środowiskowe (Vercel → Settings → Environment Variables):
 *
 * STRIPE_SECRET_KEY      – klucz Stripe (sk_test_… w podglądach, sk_live_… w produkcji). Bez niego płatność jest wyłączona;
 *                          w podglądach (nie-produkcja) zamówienie przechodzi wtedy w trybie testowym bez płatności.
 * ANTHROPIC_API_KEY      – pierwsza zwrotka piosenki na stronie zamówienia. Bez klucza sekcja się nie pokazuje,
 *                          a przycisk quizu brzmi „Przejdź do podsumowania”. VERSE_MODEL – opcjonalnie inny model.
 * LEAD_WEBHOOK_URL       – adres, pod który idzie zapisany lead (np. workflow n8n). LEAD_WEBHOOK_KEY – nagłówek X-BS-KEY.
 *                          ORDER_WEBHOOK_URL – opcjonalnie osobny adres dla informacji o rozpoczętej płatności.
 */

export const isProd = () => process.env.VERCEL_ENV === "production"

export function newId(prefix = "BS") {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${randomBytes(2).toString("hex").toUpperCase()}`
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

/** Bezpieczne odczytanie odpowiedzi z quizu (nigdy nie ufamy przeglądarce). */
export function cleanAnswers(raw: unknown): Answers {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const a: Answers = { ...EMPTY }
  for (const k of Object.keys(EMPTY) as (keyof Answers)[]) {
    const v = r[k]
    if (k === "likes") a.likes = Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 25).map((x) => x.slice(0, 40)) : []
    else if (k === "terms" || k === "remind") a[k] = v === true
    else (a[k] as string) = str(v, k === "ritual" ? 400 : 120)
  }
  return a
}

export function validLead(a: Answers): string {
  if (!a.name) return "name"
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
    kid: a.name,
    buyer: a.buyer,
    email: a.email,
    phone: `48${phoneDigits(a.phone)}`,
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
      headers: { "Content-Type": "application/json", ...(process.env.LEAD_WEBHOOK_KEY ? { "X-BS-KEY": process.env.LEAD_WEBHOOK_KEY } : {}) },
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
