// Płatność na naszej stronie (Stripe Embedded Checkout). Włącza się sama, gdy w Vercelu jest klucz publiczny
// NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY; bez niego – dotychczasowe przekierowanie na stronę Stripe.
export const EMBEDDED_PAY = !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

export const PAY_KEY = "bs-pay"
export type PayDraft = {
  clientSecret: string
  title: string // np. „Wyjątkowy prezent”
  sub: string // np. „Dla Anny od Dziadka”
  price: number
  compareAt?: number
  back: string // dokąd wraca „Zmień” (koszyk albo strona zamówienia)
  backLabel: string
  createdAt: number
}

/** Zapis szkicu płatności i przejście na /platnosc. Zwraca false, gdy brak client secret (wtedy zostaje przekierowanie). */
export function goToPayment(d: Omit<PayDraft, "createdAt">, push: (url: string) => void): boolean {
  if (!d.clientSecret) return false
  try {
    sessionStorage.setItem(PAY_KEY, JSON.stringify({ ...d, createdAt: Date.now() }))
  } catch {
    return false
  }
  push("/platnosc")
  return true
}

export function loadPayDraft(): PayDraft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(PAY_KEY) || "null") as PayDraft | null
    // sesja Stripe żyje 24 h – starszych nie wczytujemy
    if (!d?.clientSecret || Date.now() - d.createdAt > 23 * 3600 * 1000) return null
    return d
  } catch {
    return null
  }
}
