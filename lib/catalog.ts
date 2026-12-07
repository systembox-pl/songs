// Ceny i produkty (strategia lejka v2, Jerzy 4.12.2026). Jedno źródło prawdy dla strony i serwera (Stripe).

export type ItemKey = "song" | "pakiet" | "video" | "tale" | "pendrive"

export const PRICES = {
  song: 47,
  secondSong: 37, // osobna piosenka dla rodzeństwa po opłaconym zamówieniu (Jerzy 7.12)
  video: 37,
  tale: 67,
  pendrive: 57,
  shipping: 9.99,
  pakiet: 119, // piosenka + teledysk + bajka (osobno 151 zł)
} as const

export const PAKIET_FULL = PRICES.song + PRICES.video + PRICES.tale

export const ITEM_NAMES: Record<ItemKey | "shipping", string> = {
  song: "Spersonalizowana piosenka",
  pakiet: "Pakiet Prezent (piosenka + bajka + teledysk)",
  video: "Teledysk z Waszymi zdjęciami",
  tale: "Bajka z dzieckiem w roli głównej",
  pendrive: "Pendrive z piosenką",
  shipping: "Wysyłka pendrive’a",
}

export type Selection = { pakiet: boolean; video: boolean; tale: boolean; pendrive: boolean }

/** Pozycje do zapłaty. `withSong=false` – dokupienie samego dodatku po zamówieniu. */
export function lineItems(sel: Selection, withSong = true, second = false): { key: ItemKey | "shipping"; price: number }[] {
  const out: { key: ItemKey | "shipping"; price: number }[] = []
  if (sel.pakiet && withSong) out.push({ key: "pakiet", price: PRICES.pakiet })
  else {
    if (withSong) out.push({ key: "song", price: second ? PRICES.secondSong : PRICES.song })
    if (sel.video) out.push({ key: "video", price: PRICES.video })
    if (sel.tale) out.push({ key: "tale", price: PRICES.tale })
  }
  if (sel.pendrive) {
    out.push({ key: "pendrive", price: PRICES.pendrive })
    out.push({ key: "shipping", price: PRICES.shipping })
  }
  return out
}

export const total = (items: { price: number }[]) => Math.round(items.reduce((s, i) => s + i.price * 100, 0)) / 100

export const zl = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ","))
