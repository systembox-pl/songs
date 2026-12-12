// Tłumaczenia: słowniki messages/<lang>.ts (wzór: pl), podstawianie {zmiennych}, kody odpowiedzi.
// Nowy język: dopisz go do Lang (lib/markets.ts) i do DICTS poniżej – TypeScript wymusi komplet kluczy.

import pl from "../messages/pl"
import { currentMarket, type Lang } from "./markets"

/** Kształt słownika = kształt PL, ale z dowolnym tekstem (nie tylko polskim). */
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> }
export type Messages = Widen<typeof pl>

const DICTS: Record<Lang, Messages> = { pl }

export const messages = (lang: Lang = currentMarket().lang): Messages => DICTS[lang]

/** „Piosenka dla {forD}” + { forD: "Zosi" } → „Piosenka dla Zosi”. Brak zmiennej zostawia {nazwa} (widać w teście). */
export const fill = (template: string, vars: Record<string, string | number> = {}) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

/* ── Kody odpowiedzi z quizu ─────────────────────────────────────────────
 * W odpowiedziach i zamówieniach zapisujemy KOD (np. "birthday"), na ekranie – etykietę w języku rynku.
 * Stare zapisy (polskie etykiety sprzed 12.12.2026) zamieniamy na kody – w przeglądarce i na serwerze. */
export type OptField = keyof Messages["options"]
export const OPTION_FIELDS = Object.keys(pl.options) as OptField[]

export const optionCodes = <F extends OptField>(f: F) => Object.keys(pl.options[f]) as (keyof (typeof pl.options)[F] & string)[]

/** Etykieta kodu w języku (pusty kod → ""; nieznany kod → bez zmian). */
export function optionLabel(f: OptField, code: string, lang?: Lang): string {
  if (!code) return ""
  const map = messages(lang).options[f] as Record<string, string>
  return map[code] ?? code
}

/** Wartość → kod: kod zostaje kodem; etykieta z dowolnego języka (np. stara polska) → kod; inne – bez zmian. */
export function toCode(f: OptField, v: string): string {
  if (!v) return ""
  const codes = Object.keys(pl.options[f])
  if (codes.includes(v)) return v
  for (const d of Object.values(DICTS)) {
    const hit = Object.entries(d.options[f] as Record<string, string>).find(([, label]) => label === v)
    if (hit) return hit[0]
  }
  return v
}

/** Tekst odpowiedzi do podsumowań: wpis własny („Inne – wpisz”) albo etykieta kodu. */
export const optionText = (f: OptField, code: string, other = "", lang?: Lang) => (other.trim() ? other.trim() : optionLabel(f, code, lang))
