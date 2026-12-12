import { currentMarket, type Lang } from "./markets"
import { fill, messages, optionCodes, optionLabel, optionText, toCode } from "./i18n"
// Quiz – 9 kroków (widok D, GRAF 7.12; teksty COPY v1.3). Odpowiedzi trzymamy w przeglądarce do czasu zamówienia.

export type Kid = { name: string; sex: string; age: string }

export type Answers = {
  kids: Kid[] // 1–3 dzieci (rodzeństwo w jednej piosence)
  nick: string
  pron: string
  from: string
  fromOther: string
  callMe: string
  occ: string
  occOther: string
  mood: string
  moodOther: string
  style: string
  styleOther: string
  voice: string
  likes: string[]
  likesOther: string
  message: string // krok 8 – przesłanie (wymagane)
  toy: string
  pet: string
  ritual: string
  buyer: string
  email: string
  phone: string
  terms: boolean
  remind: boolean
}

export const EMPTY: Answers = {
  kids: [{ name: "", sex: "", age: "" }],
  nick: "", pron: "", from: "", fromOther: "", callMe: "",
  occ: "", occOther: "", mood: "", moodOther: "", style: "", styleOther: "", voice: "",
  likes: [], likesOther: "", message: "", toy: "", pet: "", ritual: "",
  buyer: "", email: "", phone: "", terms: false, remind: false,
}

export const MAX_KIDS = 3
export const MSG_MAX = 200

export const OPTIONS = {
  sex: optionCodes("sex"),
  age: ["0–1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"],
  from: optionCodes("from"),
  occ: optionCodes("occ"),
  mood: optionCodes("mood"),
  style: optionCodes("style"),
  voice: optionCodes("voice"),
  likes: optionCodes("likes"),
}

const KEY = "bs-answers"

/** Migracja ze starszej wersji (pojedyncze name/sex/age). */
function normalize(raw: Record<string, unknown>): Answers {
  const a = { ...EMPTY, ...raw } as Answers & { name?: string; sex?: string; age?: string }
  if (!Array.isArray(a.kids) || !a.kids.length) a.kids = [{ name: a.name ?? "", sex: a.sex ?? "", age: a.age ?? "" }]
  a.kids = a.kids.slice(0, MAX_KIDS).map((k) => ({ name: String(k?.name ?? ""), sex: String(k?.sex ?? ""), age: String(k?.age ?? "") }))
  delete a.name
  delete a.sex
  delete a.age
  return migrateAnswers(a)
}

/** Stare odpowiedzi (polskie etykiety sprzed 12.12.2026) → kody. Kody i wpisy własne zostają bez zmian. */
export function migrateAnswers(a: Answers): Answers {
  return {
    ...a,
    kids: a.kids.map((k) => ({ ...k, sex: toCode("sex", k.sex) })),
    from: toCode("from", a.from),
    occ: toCode("occ", a.occ),
    mood: toCode("mood", a.mood),
    style: toCode("style", a.style),
    voice: toCode("voice", a.voice),
    likes: a.likes.map((x) => toCode("likes", x)),
  }
}

export function loadAnswers(): Answers {
  try {
    const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY)
    if (raw) return normalize(JSON.parse(raw))
  } catch {
    /* brak dostępu do pamięci przeglądarki */
  }
  return { ...EMPTY, kids: [{ name: "", sex: "", age: "" }] }
}
export function saveAnswers(a: Answers) {
  try {
    const s = JSON.stringify(a)
    sessionStorage.setItem(KEY, s)
    localStorage.setItem(KEY, s)
  } catch {
    /* ignore */
  }
}

export const val = (main: string, other: string) => (other.trim() ? other.trim() : main)
export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
// telefon wg rynku (PL: +48, 9 cyfr)
const PHONE = currentMarket().phone
export const phoneDigits = (v: string) => {
  const d = v.replace(/\D/g, "")
  return d.length === PHONE.prefix.length + PHONE.digits && d.startsWith(PHONE.prefix) ? d.slice(PHONE.prefix.length) : d
}
export const phoneOk = (v: string) => new RegExp(`^\\d{${PHONE.digits}}$`).test(phoneDigits(v))

export const kidNames = (a: Answers) => a.kids.map((k) => k.name.trim()).filter(Boolean)

// Gramatyka (odmiana imion, tytuły) – lib/grammar/<lang>.ts. Eksporty PL zostają tu dla zgodności.
export { joinPl, genitive, instrumental, forms, songTitle, taleTitle, imageSentence, messagePlaceholder } from "./grammar/pl"
export type { Forms } from "./grammar/types"

/** Krótki opis zamówienia (CRM / Telegram / Stripe / panel) – w języku obsługi (PL). */
export function summaryLines(a: Answers, lang: Lang = "pl"): [string, string][] {
  const L = messages(lang).summary
  const kids = a.kids
    .filter((k) => k.name.trim())
    .map((k) => [k.name.trim(), k.sex ? optionLabel("sex", k.sex, lang).toLowerCase() : "", k.age ? fill(L.age, { age: k.age }) : ""].filter(Boolean).join(", "))
    .join(" + ")
  const likes = [...a.likes.map((x) => optionLabel("likes", x, lang)), a.likesOther.trim()].filter(Boolean).join(", ")
  const ours = [a.toy, a.pet, a.ritual].map((s) => s.trim()).filter(Boolean).join(" · ")
  return [
    [L.for, kids],
    [L.from, [optionText("from", a.from, a.fromOther, lang), a.callMe.trim() ? `(„${a.callMe.trim()}”)` : ""].filter(Boolean).join(" ")],
    [L.occ, optionText("occ", a.occ, a.occOther, lang)],
    [L.style, [optionText("style", a.style, a.styleOther, lang), optionText("mood", a.mood, a.moodOther, lang).toLowerCase(), optionLabel("voice", a.voice, lang).toLowerCase()].filter(Boolean).join(" · ")],
    [L.likes, likes],
    [L.message, a.message.trim() ? `„${a.message.trim()}”` : ""],
    [L.ours, ours],
    [L.nick, a.nick.trim()],
    [L.pron, a.pron.trim()],
  ].filter(([, v]) => v) as [string, string][]
}
