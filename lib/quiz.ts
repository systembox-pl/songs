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
  sex: ["Dziewczynka", "Chłopiec"],
  age: ["0–1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"],
  from: ["Mama", "Tata", "Rodzice", "Babcia", "Dziadek", "Ciocia", "Wujek", "Chrzestna", "Chrzestny"],
  occ: ["Na dobranoc", "Na co dzień", "Na urodziny", "Na Święta", "Na imieniny", "Na chrzest lub roczek", "Na pocieszenie", "Bez okazji"],
  mood: ["Spokojny, kołysankowy", "Radosny", "Zabawny", "Wzruszający", "Pełen energii"],
  style: ["Kołysanka", "Klasyczna dziecięca", "Pop", "Rock", "Akustyczna z gitarą"],
  voice: ["Głos kobiecy", "Głos męski"],
  likes: ["Zwierzęta", "Dinozaury", "Kosmos", "Taniec", "Rysowanie", "Klocki", "Morze", "Samochody"],
}

// „od kogo” w dopełniaczu (dla H1 „Piosenka dla Zosi od Mamy”)
const FROM_D: Record<string, string> = {
  Mama: "Mamy", Tata: "Taty", Rodzice: "Rodziców", Babcia: "Babci", Dziadek: "Dziadka",
  Ciocia: "Cioci", Wujek: "Wujka", Chrzestna: "Chrzestnej", Chrzestny: "Chrzestnego",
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
  return a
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
export const phoneDigits = (v: string) => v.replace(/\D/g, "").replace(/^48(?=\d{9}$)/, "")
export const phoneOk = (v: string) => /^\d{9}$/.test(phoneDigits(v))

export const kidNames = (a: Answers) => a.kids.map((k) => k.name.trim()).filter(Boolean)

/** „Zosia”, „Zosia i Antek”, „Zosia, Antek i Lena” */
export function joinPl(items: string[]) {
  if (items.length <= 1) return items[0] ?? ""
  return `${items.slice(0, -1).join(", ")} i ${items[items.length - 1]}`
}

// ---------- Odmiana imion (uproszczone reguły; gdy niepewne → null i tekst zastępczy wg COPY sekcja 7) ----------

/** Dopełniacz: „dla Zosi”, „dla Antka”. */
export function genitive(name: string, sex: string): string | null {
  const n = name.trim()
  if (!n) return null
  const low = n.toLowerCase()
  const out = (s: string) => n.slice(0, 1) + s.slice(1)
  if (low.endsWith("a")) {
    const stem = low.slice(0, -1)
    if (/[szcn]ia$/.test(low)) return out(stem) // Zuzia → Zuzi, Kasia → Kasi
    if (/ia$/.test(low)) return out(stem + "i") // Maria → Marii
    if (/[aeiouy]ja$/.test(low)) return out(low.slice(0, -2) + "i") // Maja → Mai
    if (/ja$/.test(low)) return out(stem + "i") // Lucja → Lucji
    if (/la$/.test(low)) return out(stem + "i") // Ola → Oli
    if (/[gk]a$/.test(low)) return out(stem + "i") // Olga → Olgi
    if (/[bdfłmnprstwzż]a$/.test(low)) return out(stem + "y") // Lena → Leny, Kuba → Kuby
    return null
  }
  if (sex === "Dziewczynka") return null
  if (/ek$/.test(low)) return out(low.slice(0, -2) + "ka") // Antek → Antka
  if (/ś$/.test(low)) return out(low.slice(0, -1) + "sia") // Staś → Stasia
  if (/[yi]$/.test(low)) return out(low + "ego") // Antoni → Antoniego
  if (/(er|el|eł|ec)$/.test(low)) return null // Kacper, Paweł, Michałek… – ruchome „e”, nie zgadujemy
  if (/[bcdfghjklłmnprstwz]$/.test(low)) return out(low + "a") // Jan → Jana
  return null
}

/** Narzędnik: „z Zosią”, „z Antkiem”. */
export function instrumental(name: string, sex: string): string | null {
  const n = name.trim()
  if (!n) return null
  const low = n.toLowerCase()
  const out = (s: string) => n.slice(0, 1) + s.slice(1)
  if (low.endsWith("a")) return out(low.slice(0, -1) + "ą") // Zosia → Zosią, Kuba → Kubą
  if (sex === "Dziewczynka") return null
  if (/ek$/.test(low)) return out(low.slice(0, -2) + "kiem") // Antek → Antkiem
  if (/ś$/.test(low)) return out(low.slice(0, -1) + "siem") // Staś → Stasiem
  if (/[yi]$/.test(low)) return out(low + "m") // Antoni → Antonim
  if (/(er|el|eł|ec)$/.test(low)) return null
  if (/[kg]$/.test(low)) return out(low + "iem") // Jakub? nie – tylko k/g
  if (/[bcdfhjlłmnprstwz]$/.test(low)) return out(low + "em") // Jan → Janem
  return null
}

const allOrNull = (list: (string | null)[]) => (list.every((x) => x) ? (list as string[]) : null)

export type Forms = {
  names: string[] // mianownik
  M: string // „Zosia”, „Zosia i Antek”
  D: string | null // „Zosi i Antka”
  N: string | null // „Zosią i Antkiem”
  many: boolean
  heard: string // usłyszał / usłyszała / usłyszały / usłyszeli
  role: string // w roli głównej / w rolach głównych
  fromD: string | null // „Mamy”
  fromM: string
}

export function forms(a: Answers): Forms {
  const kids = a.kids.filter((k) => k.name.trim())
  const names = kids.map((k) => k.name.trim())
  const many = names.length > 1
  const D = allOrNull(kids.map((k) => genitive(k.name, k.sex)))
  const N = allOrNull(kids.map((k) => instrumental(k.name, k.sex)))
  const girls = kids.every((k) => k.sex === "Dziewczynka")
  const heard = many ? (girls ? "usłyszały" : "usłyszeli") : kids[0]?.sex === "Chłopiec" ? "usłyszał" : "usłyszała"
  const fromM = val(a.from, a.fromOther)
  return {
    names,
    M: joinPl(names),
    D: D ? joinPl(D) : null,
    N: N ? joinPl(N) : null,
    many,
    heard,
    role: many ? "w rolach głównych" : "w roli głównej",
    fromD: a.fromOther.trim() ? null : (FROM_D[a.from] ?? null),
    fromM,
  }
}

/** „Piosenka dla Zosi od Mamy” (z tekstami zastępczymi z COPY 7). */
export function songTitle(f: Forms) {
  const forWhom = f.D ? `Piosenka dla ${f.D}` : `Piosenka: ${f.M}`
  if (!f.fromM) return forWhom
  return f.fromD ? `${forWhom} od ${f.fromD}` : `${forWhom} · od: ${f.fromM}`
}

/** „Bajka z Zosią w roli głównej” */
export function taleTitle(f: Forms) {
  if (f.N) return `Bajka z ${f.N} ${f.role}`
  return f.many ? `Bajka, w której główne role grają ${f.M}` : `Bajka, w której główną rolę gra ${f.M}`
}

/** Zdanie-obraz na stronie zamówienia (COPY 3, warianty wg okazji). */
export function imageSentence(a: Answers, f: Forms) {
  const fallback = "Wyobraź sobie ten moment, kiedy piosenka zagra po raz pierwszy."
  if (f.many) return f.D ? `Wyobraź sobie miny ${f.D}, kiedy usłyszą swoje imiona w jednej piosence.` : fallback
  const occ = a.occOther.trim() ? "" : a.occ
  if (occ === "Na dobranoc") return f.fromD ? `Wyobraź sobie wieczór, kiedy ${f.M} zasypia przy piosence od ${f.fromD}.` : `Wyobraź sobie wieczór, kiedy ${f.M} zasypia przy swojej piosence.`
  if (occ === "Na pocieszenie") return `Wyobraź sobie, że ${f.M} słyszy Twoje słowa za każdym razem, kiedy potrzebuje otuchy.`
  if (!f.D) return fallback
  if (occ === "Na urodziny") return `Wyobraź sobie minę ${f.D}, kiedy w urodziny usłyszy piosenkę o sobie.`
  if (occ === "Na Święta") return `Wyobraź sobie minę ${f.D}, kiedy pod choinką usłyszy swoje imię w piosence.`
  return f.fromD ? `Wyobraź sobie minę ${f.D}, kiedy usłyszy swoje imię w piosence od ${f.fromD}.` : `Wyobraź sobie minę ${f.D}, kiedy usłyszy swoje imię w piosence.`
}

/** Placeholder przesłania wg „od kogo” (COPY krok 8). */
export function messagePlaceholder(from: string) {
  if (from === "Babcia") return "np. Babcia zawsze będzie przy Tobie"
  if (from === "Dziadek") return "np. Dziadek zawsze będzie przy Tobie"
  if (from === "Tata") return "np. Tata jest z Ciebie dumny"
  if (from === "Ciocia" || from === "Chrzestna") return "np. Ciocia zawsze na Ciebie czeka"
  if (from === "Wujek" || from === "Chrzestny") return "np. Wujek zawsze na Ciebie czeka"
  return "np. Mama kocha Cię najbardziej na świecie"
}

/** Krótki opis zamówienia (CRM / Telegram / Stripe). */
export function summaryLines(a: Answers): [string, string][] {
  const kids = a.kids
    .filter((k) => k.name.trim())
    .map((k) => [k.name.trim(), k.sex ? k.sex.toLowerCase() : "", k.age ? `${k.age} l.` : ""].filter(Boolean).join(", "))
    .join(" + ")
  const likes = [...a.likes, a.likesOther.trim()].filter(Boolean).join(", ")
  const ours = [a.toy, a.pet, a.ritual].map((s) => s.trim()).filter(Boolean).join(" · ")
  return [
    ["Dla", kids],
    ["Od", [val(a.from, a.fromOther), a.callMe.trim() ? `(„${a.callMe.trim()}”)` : ""].filter(Boolean).join(" ")],
    ["Okazja", val(a.occ, a.occOther)],
    ["Styl", [val(a.style, a.styleOther), val(a.mood, a.moodOther).toLowerCase(), a.voice.toLowerCase()].filter(Boolean).join(" · ")],
    ["Lubi", likes],
    ["Przesłanie", a.message.trim() ? `„${a.message.trim()}”` : ""],
    ["Wasze", ours],
    ["Zdrobnienie", a.nick.trim()],
    ["Wymowa", a.pron.trim()],
  ].filter(([, v]) => v) as [string, string][]
}
