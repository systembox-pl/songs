// Ceny i produkty (strategia lejka v2, Jerzy 4.12.2026). Jedno źródło prawdy dla strony i serwera (Stripe).

export type ItemKey = "song" | "pakiet" | "video" | "tale" | "pendrive" | "version2" | "poster" | "card" | "lyrics"

export const PRICES = {
  song: 47,
  version2: 27, // druga wersja muzyczna tej samej piosenki
  poster: 14, // plakat w stylu odtwarzacza (PDF/PNG do druku)
  card: 7, // karta prezentowa z kodem QR (PDF do druku)
  lyrics: 7, // tekst piosenki w oprawie do druku (PDF)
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
  pakiet: "Pakiet Prezent (piosenka + bajka + teledysk)", // stary pakiet (zamówienia do 12.12.2026)
  version2: "Druga wersja muzyczna piosenki",
  poster: "Plakat piosenki do druku",
  card: "Karta prezentowa z kodem QR",
  lyrics: "Tekst piosenki do druku",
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

/* ── Pakiety w koszyku (Jerzy 12.12.2026) ─────────────────────────────
 * Jedno źródło prawdy: strona pokazuje, serwer liczy cenę do Stripe.
 * Cena porównawcza = suma cen jednostkowych produktów (wyliczana, nie wpisana).
 */
export type PackageId = "basic" | "gift" | "premium"

export type Package = {
  id: PackageId
  name: string
  subtitle?: string
  price: number
  items: ItemKey[] // pełna zawartość (do realizacji, maila, analityki)
  shows: ItemKey[] // pozycje na kafelku (bez powtórzeń z niższego pakietu)
  includes?: PackageId // „Wszystko z pakietu … +”
  badge?: string
}

export const PACKAGES: Package[] = [
  { id: "basic", name: "Moja piosenka", subtitle: "Mały prezent, wielkie emocje.", price: 47, items: ["song"], shows: ["song"] },
  {
    id: "gift",
    name: "Wyjątkowy prezent",
    price: 97,
    items: ["song", "version2", "video", "poster", "card", "lyrics"],
    shows: ["version2", "video", "poster", "card", "lyrics"],
    includes: "basic",
    badge: "✦ POLECANY NA PREZENT",
  },
  {
    id: "premium",
    name: "Magiczny prezent",
    price: 127,
    items: ["song", "version2", "video", "poster", "card", "lyrics", "tale"],
    shows: ["tale"],
    includes: "gift",
  },
]

export const DEFAULT_PACKAGE: PackageId = "basic"

export const isPackageId = (v: unknown): v is PackageId => v === "basic" || v === "gift" || v === "premium"
export const getPackage = (id: PackageId) => PACKAGES.find((p) => p.id === id)!

const unitPrice = (k: ItemKey) => (k in PRICES ? PRICES[k as keyof typeof PRICES] : 0)
/** Suma cen produktów kupowanych osobno. */
export const packageValue = (p: Package) => p.items.reduce((s, k) => s + unitPrice(k), 0)
export const packageSaving = (p: Package) => Math.max(0, packageValue(p) - p.price)

/** Produkty, do których klient dostarcza materiały po zapłacie. */
export const needsPhotos = (items: string[]) => items.includes("video") || items.includes("pakiet")

/** Pozycja do Stripe dla pakietu. `second` – druga piosenka dla rodzeństwa (tylko pakiet podstawowy). */
export function packageLine(id: PackageId, second = false): { key: PackageId; price: number; items: ItemKey[] } {
  const p = getPackage(id)
  const price = id === "basic" && second ? PRICES.secondSong : p.price
  return { key: id, price, items: p.items }
}
