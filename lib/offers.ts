// Oferty pozakupowe (Jerzy 12.12.2026). Czysta logika – bez Stripe i Bloba, wspólna dla strony i serwera.
// Ceny pozakupowe i zasady w jednym miejscu; ceny jednostkowe i pakiety – lib/catalog.ts.

import { PRICES, getPackage, type ItemKey, type PackageId } from "./catalog"

export const POST_PRICES = {
  upgrade: { basic: { gift: 50, premium: 80 }, gift: { premium: 30 } } as Record<string, Partial<Record<PackageId, number>>>,
  nextSong: 37, // kolejna piosenka (osobne zamówienie, osobna personalizacja)
  firstTale: 67, // pierwsza bajka dla klienta bez bajki (pakiet basic)
  nextTale: 37, // kolejna, odrębna bajka
} as const

/** Dodatki muzyczne do kupienia pojedynczo (tylko gdy nie są już w zamówieniu). */
export const SINGLE_ADDONS: ItemKey[] = ["version2", "video", "poster", "card", "lyrics"]

/** Czas dostępności ofert po zakupie (dni). null = bez terminu (decyzja biznesowa – brak sztucznego wygaśnięcia). */
export const OFFER_DAYS: number | null = null

export type OfferId = "upgrade_gift" | "upgrade_premium" | "next_song" | "first_tale" | "next_tale" | "addons"
export type PurchaseType = "initial_order" | "package_upgrade" | "additional_song" | "additional_story" | "individual_addon"

/** Stan zamówienia potrzebny do policzenia ofert. */
export type OwnedState = {
  package: PackageId // aktualny pakiet (po rozszerzeniach)
  items: ItemKey[] // produkty przypisane do głównej piosenki (z pakietu i dokupione)
  /** Kwoty zapłacone za pojedyncze dodatki do tej piosenki (bez odrębnych bajek i piosenek). */
  singlePaid: Partial<Record<ItemKey, number>>
}

export type Offer = {
  id: OfferId
  purchaseType: PurchaseType
  price: number // do zapłaty (zł brutto)
  compareAt?: number // cena porównawcza (suma cen jednostkowych albo cena regularna)
  adds: ItemKey[] // produkty dochodzące do głównej piosenki
  toPackage?: PackageId
}

const missing = (target: PackageId, s: OwnedState) => getPackage(target).items.filter((k) => !s.items.includes(k))

/**
 * Rozszerzenie pakietu: cena z cennika pozakupowego minus to, co klient już zapłacił
 * za pojedyncze dodatki wchodzące w skład docelowego pakietu (bez podwójnego naliczania).
 * Gdy nie ma czego dodać albo dopłata wyszłaby ≤ 0 – oferty nie pokazujemy (reguła do potwierdzenia biznesowego).
 */
export function upgradeOffer(s: OwnedState, to: PackageId): Offer | null {
  const base = POST_PRICES.upgrade[s.package]?.[to]
  if (base === undefined) return null
  const adds = missing(to, s)
  if (!adds.length) return null
  const credit = getPackage(to).items.reduce((sum, k) => sum + (s.singlePaid[k] ?? 0), 0)
  const price = base - credit
  if (price <= 0) return null
  const compareAt = adds.reduce((sum, k) => sum + PRICES[k as keyof typeof PRICES], 0)
  return { id: to === "gift" ? "upgrade_gift" : "upgrade_premium", purchaseType: "package_upgrade", price, compareAt: compareAt > price ? compareAt : undefined, adds, toPackage: to }
}

/** Wszystkie oferty dla zamówienia (kolejność = kolejność na stronie). */
export function offersFor(s: OwnedState): Offer[] {
  const out: Offer[] = []
  const hasTale = s.items.includes("tale")
  if (s.package === "basic") {
    const g = upgradeOffer(s, "gift")
    if (g) out.push(g)
  }
  // premium dostępny w logice (z basic – jako opcja przy ofercie gift; z gift – jako „bajka za 30 zł”)
  const p = upgradeOffer(s, "premium")
  if (p) out.push(p)
  out.push({ id: "next_song", purchaseType: "additional_song", price: POST_PRICES.nextSong, compareAt: PRICES.song, adds: [] })
  if (!hasTale && s.package === "basic") out.push({ id: "first_tale", purchaseType: "individual_addon", price: POST_PRICES.firstTale, adds: ["tale"] })
  if (hasTale) out.push({ id: "next_tale", purchaseType: "additional_story", price: POST_PRICES.nextTale, compareAt: PRICES.tale, adds: [] })
  const singles = singleAddons(s)
  if (singles.length) out.push({ id: "addons", purchaseType: "individual_addon", price: 0, adds: singles })
  return out
}

/** Pojedyncze dodatki – tylko klient basic, tylko brakujące. */
export function singleAddons(s: OwnedState): ItemKey[] {
  if (s.package !== "basic") return []
  return SINGLE_ADDONS.filter((k) => !s.items.includes(k))
}

export const addonsPrice = (keys: ItemKey[]) => keys.reduce((sum, k) => sum + PRICES[k as keyof typeof PRICES], 0)

/** Czy wybrane dodatki kosztują tyle co rozszerzenie do gift albo więcej – wtedy podpowiadamy pakiet. */
export function betterUpgrade(s: OwnedState, picked: ItemKey[]): Offer | null {
  const g = upgradeOffer(s, "gift")
  return g && picked.length && addonsPrice(picked) >= g.price ? g : null
}
