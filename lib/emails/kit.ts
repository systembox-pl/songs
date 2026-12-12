// Wspólne elementy maili (wygląd jak strona). Teksty – w szablonach języków: lib/emails/<lang>.ts.
import { CONTACT_EMAIL } from "../content"

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
export const zl = (n: number) => `${n.toFixed(2).replace(".", ",").replace(",00", "")} zł`


export const SITE = "https://www.bambisong.com"
export const C = { bg: "#fff9ec", ink: "#1e2140", muted: "#4c5070", btn: "#e5492b", cream: "#fff0c9", line: "#efe4cc" }
const HEAD = "'Baloo 2', 'Trebuchet MS', Arial, sans-serif"
const BODY = "Nunito, 'Segoe UI', Arial, Helvetica, sans-serif"

/** Wygląd jak strona: kremowe tło, biała karta, Baloo 2 + Nunito, koralowy przycisk-pigułka, ilustracja z hero. */
export function layout(title: string, body: string, preheader = "", o: { hero?: boolean; subtitle?: string } = {}) {
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet"></head>
<body style="margin:0;background:${C.bg};font-family:${BODY};color:${C.ink}">${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:20px 12px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 8px 14px"><a href="${SITE}" style="font-family:${HEAD};font-weight:800;font-size:22px;color:${C.ink};text-decoration:none">Bambi Song</a></td></tr>
<tr><td style="background:#ffffff;border-radius:22px;padding:28px 24px 26px;text-align:center">
${o.hero ? `<img src="${SITE}/img/email-hero.png" width="200" alt="" style="display:block;margin:0 auto 10px;width:200px;max-width:70%;height:auto;border:0">` : ""}
<div style="font-family:${HEAD};font-weight:800;font-size:28px;line-height:1.15;color:${C.ink}">${title}</div>
${o.subtitle ? `<div style="font-family:${HEAD};font-weight:800;font-size:19px;line-height:1.3;color:${C.btn};margin-top:4px">${o.subtitle}</div>` : ""}
<div style="font-size:17px;line-height:1.5;margin-top:16px;text-align:left">${body}</div>
</td></tr>
<tr><td style="padding:16px 8px 0;font-size:12px;line-height:1.5;color:${C.muted};text-align:center">IHUB GROUP sp. z o.o., ul. Stefana Batorego 18/108, 02-591 Warszawa<br>Pytania? Odpisz na tego maila albo napisz na <a href="mailto:${CONTACT_EMAIL}" style="color:${C.muted}">${CONTACT_EMAIL}</a>.</td></tr>
</table></td></tr></table></body></html>`
}

export const button = (href: string, label: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td align="center" style="background:${C.btn};border-radius:999px"><a href="${href}" style="display:block;padding:17px 20px;font-family:${HEAD};font-weight:800;font-size:19px;color:#ffffff;text-decoration:none;text-align:center">${label} &rarr;</a></td></tr></table>`

export const cream = (html: string) => `<div style="background:${C.cream};border-radius:18px;padding:14px 18px;font-size:15px;line-height:1.45;color:#7a3e12;margin-top:16px">${html}</div>`

