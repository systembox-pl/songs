import "server-only"
import { ITEM_NAMES } from "./catalog"
import { CONTACT_EMAIL } from "./content"

/*
 * E-maile do klientów przez Resend (domena bambisong.com zweryfikowana w Resend).
 * Zmienne (Vercel): RESEND_API_KEY; opcjonalnie EMAIL_FROM (domyślnie „Bambi Song <kontakt@bambisong.com>”).
 * Bez klucza nic nie jest wysyłane.
 */

const FROM = () => process.env.EMAIL_FROM || `Bambi Song <${CONTACT_EMAIL}>`

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
const zl = (n: number) => `${n.toFixed(2).replace(".", ",").replace(",00", "")} zł`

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

function layout(title: string, body: string) {
  return `<!doctype html><html lang="pl"><body style="margin:0;background:#fff9ec;font-family:Arial,Helvetica,sans-serif;color:#1e2140">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff9ec"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px">
<tr><td style="padding:28px 28px 8px;font-size:15px;font-weight:bold;color:#d4553a">Bambi Song</td></tr>
<tr><td style="padding:0 28px;font-size:24px;line-height:1.25;font-weight:bold">${title}</td></tr>
<tr><td style="padding:16px 28px 28px;font-size:16px;line-height:1.55">${body}</td></tr>
</table>
<p style="max-width:520px;font-size:12px;line-height:1.5;color:#6b6e85;margin:16px auto 0">IHUB GROUP sp. z o.o., ul. Stefana Batorego 18/108, 02-591 Warszawa · Pytania? Odpisz na tego maila albo napisz na ${CONTACT_EMAIL}.</p>
</td></tr></table></body></html>`
}

const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${href}" style="display:inline-block;background:#d4553a;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:12px">${label}</a></p>`

/** Potwierdzenie opłaconego zamówienia (z webhooka Stripe). */
export function orderConfirmation(o: {
  order: string
  kidD?: string // dopełniacz imienia/imion, np. „Adama i Zosi”
  items: string[]
  total: number
  photosUrl?: string
}) {
  const items = o.items.filter((k) => k !== "shipping")
  const hasVideo = items.includes("video") || items.includes("pakiet")
  const hasTale = items.includes("tale") || items.includes("pakiet")
  const hasPendrive = items.includes("pendrive")
  const forKid = o.kidD ? ` dla ${o.kidD}` : ""
  const subject = `Dziękujemy! Piosenka${forKid} już powstaje (zamówienie ${o.order})`

  const list = o.items.map((k) => `<li>${esc(ITEM_NAMES[k as keyof typeof ITEM_NAMES] ?? k)}</li>`).join("")
  const steps = [
    `<li><b>Piosenka</b> – zwykle w ciągu 2 godzin, najpóźniej w 24 godziny. Link do odsłuchu i pobrania wyślemy e-mailem i SMS-em.</li>`,
    hasTale ? `<li><b>Bajka</b> – wyślemy ją osobnym e-mailem.</li>` : "",
    hasVideo ? `<li><b>Teledysk</b> – zrobimy go, gdy dodasz zdjęcia (do 10).</li>` : "",
    hasPendrive ? `<li><b>Pendrive</b> – wyślemy, gdy wszystko będzie gotowe. Numer przesyłki dostaniesz e-mailem.</li>` : "",
  ].join("")

  const html = layout(
    `Dziękujemy! Piosenka${esc(forKid)} już powstaje`,
    `<p style="margin:0 0 12px">Zamówienie <b>${esc(o.order)}</b> jest opłacone.</p>
<ul style="margin:0 0 12px;padding-left:20px">${list}</ul>
<p style="margin:0 0 16px">Zapłacono: <b>${zl(o.total)}</b></p>
<p style="margin:0 0 6px;font-weight:bold">Co dalej</p>
<ul style="margin:0;padding-left:20px">${steps}</ul>
${hasVideo && o.photosUrl ? button(o.photosUrl, "Dodaj zdjęcia do teledysku") : ""}
<p style="margin:16px 0 0;color:#6b6e85;font-size:14px">Wiadomość nie dotarła albo coś się nie zgadza? Po prostu odpisz na tego maila.</p>`,
  )

  const text = [
    `Dziękujemy! Piosenka${forKid} już powstaje.`,
    `Zamówienie ${o.order} jest opłacone. Zapłacono: ${zl(o.total)}.`,
    "",
    ...o.items.map((k) => `- ${ITEM_NAMES[k as keyof typeof ITEM_NAMES] ?? k}`),
    "",
    "Co dalej:",
    "- Piosenka: zwykle w ciągu 2 godzin, najpóźniej w 24 godziny. Link wyślemy e-mailem i SMS-em.",
    ...[
      hasTale ? "- Bajka: wyślemy ją osobnym e-mailem." : "",
      hasVideo ? `- Teledysk: zrobimy go, gdy dodasz zdjęcia (do 10)${o.photosUrl ? `: ${o.photosUrl}` : "."}` : "",
      hasPendrive ? "- Pendrive: wyślemy, gdy wszystko będzie gotowe." : "",
    ].filter(Boolean),
    "",
    `Pytania? Odpisz na tego maila albo napisz na ${CONTACT_EMAIL}.`,
  ].join("\n")

  return { subject, html, text }
}
