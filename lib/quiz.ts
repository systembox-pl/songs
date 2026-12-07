// Quiz – 9 kroków (makieta v2, kierunek A). Odpowiedzi trzymamy w przeglądarce (sessionStorage) do czasu zamówienia.

export type Answers = {
  name: string
  nick: string
  pron: string
  sex: string
  age: string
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
  name: "", nick: "", pron: "", sex: "", age: "", from: "", fromOther: "", callMe: "",
  occ: "", occOther: "", mood: "", moodOther: "", style: "", styleOther: "", voice: "",
  likes: [], likesOther: "", toy: "", pet: "", ritual: "", buyer: "", email: "", phone: "",
  terms: false, remind: false,
}

export const OPTIONS = {
  sex: ["Dziewczynka", "Chłopiec"],
  age: ["0–1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"],
  from: ["Mama", "Tata", "Rodzice", "Babcia", "Dziadek", "Dziadkowie", "Ciocia", "Wujek", "Chrzestna", "Chrzestny", "Rodzeństwo"],
  occ: ["Na dobranoc", "Na co dzień", "Urodziny", "Święta", "Imieniny", "Chrzest lub roczek", "Na pocieszenie", "Bez okazji"],
  mood: ["Spokojny, kołysankowy", "Radosny", "Zabawny", "Wzruszający", "Pełen energii"],
  style: ["Kołysanka", "Dziecięca klasyczna", "Pop", "Rock", "Disco", "Akustyczna z gitarą"],
  voice: ["Głos kobiecy", "Głos męski"],
  likes: ["Zwierzęta", "Koty", "Psy", "Konie", "Dinozaury", "Traktory i koparki", "Samochody", "Kosmos", "Księżyc i gwiazdy", "Piłka", "Taniec", "Śpiewanie", "Rysowanie", "Klocki", "Kąpiel", "Śnieg i sanki", "Morze"],
}

/** Mapowanie kafelków ze strony głównej („Od kogo”, „Okazja”) na odpowiedzi w quizie. */
export const FROM_TILES: { label: string; value: string }[] = [
  { label: "Od mamy", value: "Mama" },
  { label: "Od taty", value: "Tata" },
  { label: "Od babci i dziadka", value: "Dziadkowie" },
  { label: "Od cioci, wujka, chrzestnych", value: "" },
]
export const OCC_TILES: { label: string; value: string }[] = [
  { label: "Na dobranoc", value: "Na dobranoc" },
  { label: "Na urodziny", value: "Urodziny" },
  { label: "Na Święta", value: "Święta" },
  { label: "Na co dzień", value: "Na co dzień" },
]

const KEY = "bs-answers"
export function loadAnswers(): Answers {
  try {
    const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY)
    if (raw) return { ...EMPTY, ...JSON.parse(raw) }
  } catch {
    /* brak dostępu do pamięci przeglądarki */
  }
  return { ...EMPTY }
}
export function saveAnswers(a: Answers) {
  try {
    const s = JSON.stringify(a)
    sessionStorage.setItem(KEY, s)
    localStorage.setItem(KEY, s) // przeżyje zamknięcie karty (powrót z przypomnienia)
  } catch {
    /* ignore */
  }
}

export const val = (main: string, other: string) => (other.trim() ? other.trim() : main)

export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
export const phoneDigits = (v: string) => v.replace(/\D/g, "").replace(/^48(?=\d{9}$)/, "")
export const phoneOk = (v: string) => /^\d{9}$/.test(phoneDigits(v))

/**
 * Dopełniacz imienia („dla Zuzi”, „dla Antka”) – reguły uproszczone.
 * Gdy reguła nie pasuje pewnie, zwracamy mianownik (lepiej „dla Nikola” niż błędna odmiana).
 */
export function genitive(name: string, sex: string): string {
  const n = name.trim()
  if (!n) return n
  const low = n.toLowerCase()
  const keepCase = (s: string) => n.slice(0, 1) + s.slice(1)
  if (low.endsWith("a")) {
    const stem = low.slice(0, -1)
    if (/[szcn]ia$/.test(low)) return keepCase(stem) // Zuzia → Zuzi, Kasia → Kasi, Ania → Ani
    if (/ia$/.test(low)) return keepCase(stem + "i") // Maria → Marii, Julia → Julii
    if (/[aeiouy]ja$/.test(low)) return keepCase(low.slice(0, -2) + "i") // Maja → Mai
    if (/ja$/.test(low)) return keepCase(stem + "i") // Lucja → Lucji
    if (/la$/.test(low)) return keepCase(stem + "i") // Ola → Oli
    if (/[gk]a$/.test(low)) return keepCase(stem + "i") // Olga → Olgi, Inka → Inki
    if (/[bdfłmnprstwzż]a$/.test(low)) return keepCase(stem + "y") // Lena → Leny, Kuba → Kuby, Róża → Róży
    return n
  }
  if (sex === "Dziewczynka") return n // np. Nikol, Ruth – nie odmieniamy
  if (/ek$/.test(low)) return keepCase(low.slice(0, -2) + "ka") // Antek → Antka
  if (/ś$/.test(low)) return keepCase(low.slice(0, -1) + "sia") // Staś → Stasia
  if (/[yi]$/.test(low)) return keepCase(low + "ego") // Jerzy → Jerzego, Antoni → Antoniego
  if (/[bcdfghjklłmnprstwz]$/.test(low)) return keepCase(low + "a") // Jan → Jana
  return n
}

/** Krótki opis zamówienia (do CRM / e-maila / Stripe). */
export function summaryLines(a: Answers): [string, string][] {
  const likes = [...a.likes, a.likesOther.trim()].filter(Boolean).join(", ")
  const ours = [a.toy, a.pet, a.ritual].map((s) => s.trim()).filter(Boolean).join(" · ")
  return [
    ["Dla", [a.name, a.age ? `${a.age} ${a.age === "0–1" ? "rok" : "l."}` : ""].filter(Boolean).join(", ")],
    ["Od", [val(a.from, a.fromOther), a.callMe.trim() ? `(„${a.callMe.trim()}”)` : ""].filter(Boolean).join(" ")],
    ["Okazja", val(a.occ, a.occOther)],
    ["Styl", [val(a.style, a.styleOther), val(a.mood, a.moodOther).toLowerCase(), a.voice.toLowerCase()].filter(Boolean).join(" · ")],
    ["Lubi", likes],
    ["Tylko Wasze", ours],
  ].filter(([, v]) => v) as [string, string][]
}
