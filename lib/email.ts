import "server-only"
import { CONTACT_EMAIL } from "./content"
import type { Lang } from "./markets"
import { emailsPl } from "./emails/pl"

/*
 * E-maile do klientów przez Resend (domena bambisong.com zweryfikowana w Resend).
 * Zmienne (Vercel): RESEND_API_KEY; opcjonalnie EMAIL_FROM (domyślnie „Bambi Song <kontakt@bambisong.com>”).
 * Bez klucza nic nie jest wysyłane.
 * Treści – szablony wg języka klienta (lib/emails/<lang>.ts); język zapisany w zamówieniu (domyślnie pl).
 */

const FROM = () => process.env.EMAIL_FROM || `Bambi Song <${CONTACT_EMAIL}>`

export async function sendEmail(o: { to: string; subject: string; html: string; text: string; idempotencyKey?: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY
  if (!key || !o.to) return false
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(o.idempotencyKey ? { "Idempotency-Key": o.idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: FROM(), to: [o.to], reply_to: CONTACT_EMAIL, subject: o.subject, html: o.html, text: o.text }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) console.warn(`[email] ${res.status}: ${(await res.text()).slice(0, 300)}`)
    return res.ok
  } catch (e) {
    console.warn(`[email] ${(e as Error).message}`)
    return false
  }
}


/** Każdy język musi mieć komplet szablonów o tych samych danych wejściowych co PL. */
export type EmailTemplates = typeof emailsPl
const TEMPLATES: Record<Lang, EmailTemplates> = { pl: emailsPl }

type Args<K extends keyof EmailTemplates> = Parameters<EmailTemplates[K]>[0]
export const orderConfirmation = (o: Args<"orderConfirmation">, lang: Lang = "pl") => TEMPLATES[lang].orderConfirmation(o)
export const songReady = (o: Args<"songReady">, lang: Lang = "pl") => TEMPLATES[lang].songReady(o)
export const upsellConfirmation = (o: Args<"upsellConfirmation">, lang: Lang = "pl") => TEMPLATES[lang].upsellConfirmation(o)
