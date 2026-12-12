// Szablony e-maili PL (wzór). Nowy język: lib/emails/<lang>.ts o tym samym kształcie (EmailTemplates).
import { ITEM_NAMES } from "../catalog"
import { CONTACT_EMAIL } from "../content"
import { C, button, cream, esc, layout, zl } from "./kit"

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

export const emailsPl = { orderConfirmation, songReady, upsellConfirmation }
