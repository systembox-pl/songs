// Wspólny interfejs gramatyki – każdy język dostarcza te same funkcje (lib/grammar/<lang>.ts).
// W językach bez odmiany imion (de, en) D i N to po prostu mianownik.
import type { Answers } from "../quiz"

export type Forms = {
  names: string[] // mianownik
  M: string // „Zosia”, „Zosia i Antek”
  D: string | null // forma „dla …” (PL: dopełniacz; null = nie wiemy, tekst zastępczy)
  N: string | null // forma „z …” (PL: narzędnik)
  many: boolean
  heard: string // czasownik „usłyszy/usłyszał…” w formie zgodnej z dziećmi
  role: string // „w roli głównej” / „w rolach głównych”
  fromD: string | null // „od kogo” w formie po przyimku (PL: „od Mamy”)
  fromM: string // „od kogo” jak wpisano / etykieta
}

export type Grammar = {
  joinList: (items: string[]) => string
  forms: (a: Answers) => Forms
  songTitle: (f: Forms) => string
  taleTitle: (f: Forms) => string
  imageSentence: (a: Answers, f: Forms) => string
  messagePlaceholder: (fromCode: string) => string
}
