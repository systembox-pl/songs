"use client"
import { netOf } from "./markets"

/*
 * Google Analytics 4 z trybem zgody (Consent Mode v2, wariant zaawansowany) – decyzja Jerzego 10.12:
 * GA ładuje się na każdej stronie od razu. Bez zgody wysyła pomiary bez plików cookies (analytics_storage: denied),
 * po zgodzie analitycznej – pełne (granted). Zgoda marketingowa włącza ad_storage / ad_user_data / ad_personalization.
 * Identyfikator: GA_MEASUREMENT_ID (G-…) w Vercelu. Kwoty w zdarzeniach – netto (brutto / 1,23), PLN.
 */

type Gtag = (...a: unknown[]) => void
const w = () => window as unknown as { dataLayer?: unknown[]; gtag?: Gtag }

export function loadGA(id: string, prefs: { a: boolean; m: boolean } | null) {
  if (!id || w().gtag) return
  const win = w()
  win.dataLayer = win.dataLayer || []
  // gtag musi przekazywać obiekt `arguments`, nie tablicę – tak wymaga gtag.js
  win.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    win.dataLayer!.push(arguments)
  } as Gtag
  const g = win.gtag
  const grant = (on: boolean | undefined) => (on ? "granted" : "denied")
  g("consent", "default", {
    analytics_storage: grant(prefs?.a),
    ad_storage: grant(prefs?.m),
    ad_user_data: grant(prefs?.m),
    ad_personalization: grant(prefs?.m),
    wait_for_update: 500,
  })
  g("js", new Date())
  g("config", id)
  const s = document.createElement("script")
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.appendChild(s)
}

export function gaConsent(prefs: { a: boolean; m: boolean }) {
  const g = w().gtag
  if (!g) return
  const grant = (on: boolean) => (on ? "granted" : "denied")
  g("consent", "update", { analytics_storage: grant(prefs.a), ad_storage: grant(prefs.m), ad_user_data: grant(prefs.m), ad_personalization: grant(prefs.m) })
}

export function gaEvent(name: string, params?: Record<string, unknown>) {
  const g = w().gtag
  if (g) g("event", name, params ?? {})
}

/** Netto wg VAT bieżącego rynku (nazwa historyczna – dziś PL). */
export const netPLN = (gross: number) => netOf(gross)
