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

const SITE = "https://www.bambisong.com"
const C = { bg: "#fff9ec", ink: "#1e2140", muted: "#4c5070", btn: "#e5492b", cream: "#fff0c9", line: "#efe4cc" }
const HEAD = "'Baloo 2', 'Trebuchet MS', Arial, sans-serif"
const BODY = "Nunito, 'Segoe UI', Arial, Helvetica, sans-serif"

/** Wygląd jak strona: kremowe tło, biała karta, Baloo 2 + Nunito, koralowy przycisk-pigułka, ilustracja z hero. */
function layout(title: string, body: string, preheader = "", o: { hero?: boolean; subtitle?: string } = {}) {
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

const button = (href: string, label: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td align="center" style="background:${C.btn};border-radius:999px"><a href="${href}" style="display:block;padding:17px 20px;font-family:${HEAD};font-weight:800;font-size:19px;color:#ffffff;text-decoration:none;text-align:center">${label} &rarr;</a></td></tr></table>`

const cream = (html: string) => `<div style="background:${C.cream};border-radius:18px;padding:14px 18px;font-size:15px;line-height:1.45;color:#7a3e12;margin-top:16px">${html}</div>`

/** Potwierdzenie opłaconego zamówienia (z webhooka Stripe). */
export function orderConfirmation(o: {
  order: string
  kidD?: string // dopełniacz imienia/imion, np. „Adama i Zosi”
  items: string[]
  packageName?: string
  deliverBy?: string // „13.12.2026, 05:41”
  total: number
  photosUrl?: string
  orderUrl?: string // bezpieczny link do strony zamówienia
}) {
  const items = o.items.filter((k) => k !== "shipping")
  const extras = items.filter((k) => ["version2", "poster", "card", "lyrics"].includes(k))
  const hasVideo = items.includes("video") || items.includes("pakiet")
  const hasTale = items.includes("tale") || items.includes("pakiet")
  const hasPendrive = items.includes("pendrive")
  const forKid = o.kidD ? ` dla ${o.kidD}` : ""
  const subject = `Dziękujemy! Piosenka${forKid} już powstaje (zamówienie ${o.order})`

  const list = o.items.map((k) => `<li>${esc(ITEM_NAMES[k as keyof typeof ITEM_NAMES] ?? k)}</li>`).join("")
  const steps = [
    `<li><b>Piosenka</b>${extras.length ? " (razem z " + extras.map((k) => esc(ITEM_NAMES[k as keyof typeof ITEM_NAMES].toLowerCase())).join(", ") + ")" : ""} – zwykle w ciągu 2 godzin, najpóźniej ${o.deliverBy ? `do ${esc(o.deliverBy)}` : "w 24 godziny"}. Link do odsłuchu i pobrania wyślemy e-mailem i SMS-em.</li>`,
    hasTale ? `<li><b>Bajka</b> – wyślemy ją osobnym e-mailem.</li>` : "",
    hasVideo ? `<li><b>Teledysk</b> – zrobimy go, gdy dodasz zdjęcia (do 10).</li>` : "",
    hasPendrive ? `<li><b>Pendrive</b> – wyślemy, gdy wszystko będzie gotowe. Numer przesyłki dostaniesz e-mailem.</li>` : "",
  ].join("")

  const html = layout(
    `Dziękujemy! Piosenka${esc(forKid)} już powstaje`,
    `<p style="margin:0 0 12px">Zamówienie <b>${esc(o.order)}</b> jest opłacone.${o.packageName ? ` Pakiet: <b>${esc(o.packageName)}</b>.` : ""}</p>
<ul style="margin:0 0 12px;padding-left:20px">${list}</ul>
<p style="margin:0 0 16px">Zapłacono: <b>${zl(o.total)}</b></p>
<p style="margin:0 0 6px;font-weight:bold">Co dalej</p>
<ul style="margin:0;padding-left:20px">${steps}</ul>
${hasVideo && o.photosUrl ? button(o.photosUrl, "Dodaj zdjęcia do teledysku") : ""}
${o.orderUrl ? `<p style="margin:16px 0 0">Twoje zamówienie (status, szczegóły, zdjęcia): <a href="${o.orderUrl}" style="color:${C.btn};font-weight:700">zobacz zamówienie</a>.</p>` : ""}
<p style="margin:16px 0 0;color:${C.muted};font-size:15px">Wiadomość nie dotarła albo coś się nie zgadza? Po prostu odpisz na tego maila.</p>`,
    "",
    { hero: true },
  )

  const text = [
    `Dziękujemy! Piosenka${forKid} już powstaje.`,
    `Zamówienie ${o.order} jest opłacone. Zapłacono: ${zl(o.total)}.`,
    "",
    ...o.items.map((k) => `- ${ITEM_NAMES[k as keyof typeof ITEM_NAMES] ?? k}`),
    "",
    "Co dalej:",
    `- Piosenka${extras.length ? " (razem z " + extras.map((k) => ITEM_NAMES[k as keyof typeof ITEM_NAMES].toLowerCase()).join(", ") + ")" : ""}: zwykle w ciągu 2 godzin, najpóźniej ${o.deliverBy ? `do ${o.deliverBy}` : "w 24 godziny"}. Link wyślemy e-mailem i SMS-em.`,
    ...[
      hasTale ? "- Bajka: wyślemy ją osobnym e-mailem." : "",
      hasVideo ? `- Teledysk: zrobimy go, gdy dodasz zdjęcia (do 10)${o.photosUrl ? `: ${o.photosUrl}` : "."}` : "",
      hasPendrive ? "- Pendrive: wyślemy, gdy wszystko będzie gotowe." : "",
    ].filter(Boolean),
    "",
    ...(o.orderUrl ? ["", `Twoje zamówienie: ${o.orderUrl}`] : []),
    `Pytania? Odpisz na tego maila albo napisz na ${CONTACT_EMAIL}.`,
  ].join("\n")

  return { subject, html, text }
}

/** Piosenka gotowa – tekst wg COPY „E-mail 2” (copy/projekty/bambi-song-teksty.md). */
export function songReady(o: { buyer?: string; forD: string; fromD?: string; kidM?: string; url: string; extras?: boolean }) {
  const getLine = o.extras
    ? "Pod tym samym linkiem pobierzesz plik MP3, tekst i dodatki z pakietu: drugą wersję piosenki, plakat, kartę z kodem QR i tekst do druku. Link możesz przesłać dalej – zadziała u każdego."
    : "Pod tym samym linkiem pobierzesz plik MP3 i tekst. Link możesz przesłać dalej – zadziała u każdego."
  const subject = `Piosenka dla ${o.forD} jest gotowa`
  const many = /,| i /.test(o.kidM ?? "")
  const preheader = o.kidM ? `Posłuchaj jej, zanim ${many ? "usłyszą" : "usłyszy"} ją ${o.kidM}.` : "Posłuchaj jej jako pierwszy."
  const hello = o.buyer ? `Dzień dobry, ${esc(o.buyer)}!` : "Dzień dobry!"
  const fromPart = o.fromD ? ` od ${esc(o.fromD)}` : ""
  const html = layout(
    `Piosenka dla ${esc(o.forD)} jest gotowa`,
    `<p style="margin:0 0 10px">${hello}</p>
<p style="margin:0">Piosenka dla ${esc(o.forD)}${fromPart} jest gotowa.</p>
${button(o.url, "Posłuchaj piosenki")}
<p style="margin:0">${getLine}</p>
${cream(`Jeśli przycisk nie działa, skopiuj link:<br><a href="${o.url}" style="color:${C.btn};font-weight:700;word-break:break-all">${o.url}</a>`)}
<p style="margin:18px 0 0">Pytania? Odpisz na tego maila.<br><b>Zespół Bambi Song</b></p>`,
    preheader,
    { hero: true, subtitle: o.fromD ? `od ${esc(o.fromD)} ❤` : undefined },
  )
  const text = [
    o.buyer ? `Dzień dobry, ${o.buyer}!` : "Dzień dobry!",
    "",
    `Piosenka dla ${o.forD}${o.fromD ? ` od ${o.fromD}` : ""} jest gotowa.`,
    `Posłuchaj: ${o.url}`,
    "",
    getLine,
    "",
    "Pytania? Odpisz na tego maila.",
    "Zespół Bambi Song",
  ].join("\n")
  return { subject, html, text }
}

/** Potwierdzenie dodatkowego zakupu (rozszerzenie pakietu, dodatek, kolejna bajka). */
export function upsellConfirmation(o: {
  order: string
  kidD?: string
  type: string
  added: string[]
  tale?: { who: string; name: string; theme: string }
  amount: number
  packageName: string
  contents: string[]
  photosUrl?: string
  orderUrl?: string
}) {
  const name = (k: string) => ITEM_NAMES[k as keyof typeof ITEM_NAMES] ?? k
  const what =
    o.type === "package_upgrade"
      ? `Twoje zamówienie zostało rozszerzone do pakietu „${o.packageName}”.`
      : o.type === "additional_story"
        ? `Dodaliśmy kolejną bajkę${o.tale?.name ? ` – ${o.tale.name} w roli głównej` : ""}. To osobna, nowa historia.`
        : "Dodatkowy produkt został dodany do Twojego zamówienia."
  const added = o.type === "additional_story" ? ["Kolejna bajka audio"] : o.added.map(name)
  const subject = `Dziękujemy! Prezent${o.kidD ? ` dla ${o.kidD}` : ""} został rozszerzony (zamówienie ${o.order})`
  const steps = [
    o.added.some((k) => ["version2", "poster", "card", "lyrics"].includes(k)) ? "Drugą wersję, plakat, kartę i tekst do druku dostaniesz razem z piosenką (albo w ciągu 24 godzin, jeśli piosenka jest już gotowa)." : "",
    o.added.includes("video") ? "Teledysk zrobimy w ciągu 3 dni roboczych od dodania zdjęć." : "",
    o.added.includes("tale") || o.type === "additional_story" ? "Bajkę wyślemy w ciągu 3 dni roboczych, e-mailem i SMS-em." : "",
  ].filter(Boolean)
  const html = layout(
    "Twój prezent został rozszerzony! ❤️",
    `<p style="margin:0 0 12px">${esc(what)}</p>
<p style="margin:0 0 6px;font-weight:bold">Dokupione</p>
<ul style="margin:0 0 12px;padding-left:20px">${added.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<p style="margin:0 0 12px">Dopłata: <b>${zl(o.amount)}</b></p>
<p style="margin:0 0 6px;font-weight:bold">Twoje zamówienie ${esc(o.order)} zawiera teraz</p>
<ul style="margin:0 0 12px;padding-left:20px">${o.contents.map((k) => `<li>${esc(name(k))}</li>`).join("")}</ul>
${steps.length ? `<p style="margin:0 0 6px;font-weight:bold">Co dalej</p><ul style="margin:0;padding-left:20px">${steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
${o.photosUrl ? button(o.photosUrl, "Dodaj zdjęcia do teledysku") : o.orderUrl ? button(o.orderUrl, "Zobacz zamówienie") : ""}
<p style="margin:16px 0 0;color:${C.muted};font-size:15px">Pytania? Po prostu odpisz na tego maila.</p>`,
    "",
  )
  const text = [
    "Twój prezent został rozszerzony!",
    what,
    "",
    "Dokupione:",
    ...added.map((x) => `- ${x}`),
    `Dopłata: ${zl(o.amount)}`,
    "",
    `Zamówienie ${o.order} zawiera teraz:`,
    ...o.contents.map((k) => `- ${name(k)}`),
    ...(steps.length ? ["", "Co dalej:", ...steps.map((x) => `- ${x}`)] : []),
    ...(o.photosUrl ? ["", `Dodaj zdjęcia: ${o.photosUrl}`] : []),
    ...(o.orderUrl ? ["", `Twoje zamówienie: ${o.orderUrl}`] : []),
    "",
    `Pytania? Odpisz na tego maila albo napisz na ${CONTACT_EMAIL}.`,
  ].join("\n")
  return { subject, html, text }
}
