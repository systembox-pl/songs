// Gramatyka PL: odmiana imion (uproszczone reguły; gdy niepewne → null i tekst zastępczy wg COPY sekcja 7).
// Działa na KODACH odpowiedzi (sex: girl/boy, from: mom…, occ: bedtime…), etykiety – z messages/pl.ts.
import type { Answers } from "../quiz"
import { optionText } from "../i18n"
import type { Forms, Grammar } from "./types"

/** „Zosia”, „Zosia i Antek”, „Zosia, Antek i Lena” */
export function joinPl(items: string[]) {
  if (items.length <= 1) return items[0] ?? ""
  return `${items.slice(0, -1).join(", ")} i ${items[items.length - 1]}`
}

const isGirl = (sex: string) => sex === "girl"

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
  if (isGirl(sex)) return null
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
  if (isGirl(sex)) return null
  if (/ek$/.test(low)) return out(low.slice(0, -2) + "kiem") // Antek → Antkiem
  if (/ś$/.test(low)) return out(low.slice(0, -1) + "siem") // Staś → Stasiem
  if (/[yi]$/.test(low)) return out(low + "m") // Antoni → Antonim
  if (/(er|el|eł|ec)$/.test(low)) return null
  if (/[kg]$/.test(low)) return out(low + "iem")
  if (/[bcdfhjlłmnprstwz]$/.test(low)) return out(low + "em") // Jan → Janem
  return null
}

// „od kogo” w dopełniaczu (dla H1 „Piosenka dla Zosi od Mamy”) – wg kodu
const FROM_D: Record<string, string> = {
  mom: "Mamy", dad: "Taty", parents: "Rodziców", grandma: "Babci", grandpa: "Dziadka",
  aunt: "Cioci", uncle: "Wujka", godmother: "Chrzestnej", godfather: "Chrzestnego",
}

const allOrNull = (list: (string | null)[]) => (list.every((x) => x) ? (list as string[]) : null)

export function forms(a: Answers): Forms {
  const kids = a.kids.filter((k) => k.name.trim())
  const names = kids.map((k) => k.name.trim())
  const many = names.length > 1
  const D = allOrNull(kids.map((k) => genitive(k.name, k.sex)))
  const N = allOrNull(kids.map((k) => instrumental(k.name, k.sex)))
  const girls = kids.every((k) => isGirl(k.sex))
  const heard = many ? (girls ? "usłyszały" : "usłyszeli") : kids[0]?.sex === "boy" ? "usłyszał" : "usłyszała"
  return {
    names,
    M: joinPl(names),
    D: D ? joinPl(D) : null,
    N: N ? joinPl(N) : null,
    many,
    heard,
    role: many ? "w rolach głównych" : "w roli głównej",
    fromD: a.fromOther.trim() ? null : (FROM_D[a.from] ?? null),
    fromM: optionText("from", a.from, a.fromOther, "pl"),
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
  if (occ === "bedtime") return f.fromD ? `Wyobraź sobie wieczór, kiedy ${f.M} zasypia przy piosence od ${f.fromD}.` : `Wyobraź sobie wieczór, kiedy ${f.M} zasypia przy swojej piosence.`
  if (occ === "comfort") return `Wyobraź sobie, że ${f.M} słyszy Twoje słowa za każdym razem, kiedy potrzebuje otuchy.`
  if (!f.D) return fallback
  if (occ === "birthday") return `Wyobraź sobie minę ${f.D}, kiedy w urodziny usłyszy piosenkę o sobie.`
  if (occ === "christmas") return `Wyobraź sobie minę ${f.D}, kiedy pod choinką usłyszy swoje imię w piosence.`
  return f.fromD ? `Wyobraź sobie minę ${f.D}, kiedy usłyszy swoje imię w piosence od ${f.fromD}.` : `Wyobraź sobie minę ${f.D}, kiedy usłyszy swoje imię w piosence.`
}

/** Placeholder przesłania wg „od kogo” (COPY krok 8). */
export function messagePlaceholder(from: string) {
  if (from === "grandma") return "np. Babcia zawsze będzie przy Tobie"
  if (from === "grandpa") return "np. Dziadek zawsze będzie przy Tobie"
  if (from === "dad") return "np. Tata jest z Ciebie dumny"
  if (from === "aunt" || from === "godmother") return "np. Ciocia zawsze na Ciebie czeka"
  if (from === "uncle" || from === "godfather") return "np. Wujek zawsze na Ciebie czeka"
  return "np. Mama kocha Cię najbardziej na świecie"
}

export const grammarPl: Grammar = { joinList: joinPl, forms, songTitle, taleTitle, imageSentence, messagePlaceholder }
