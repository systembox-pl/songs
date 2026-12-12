// Rynki (kraj + język + waluta + zasady). Jedno źródło prawdy dla wszystkiego, co zależy od kraju.
// Dziś aktywny jest tylko rynek polski. Nowy rynek = nowy wpis tutaj + tłumaczenie messages/<lang>.ts
// + regulamin/polityka w content/<rynek>/ + ceny (lib/catalog.ts – później per rynek).
// Plik bez zależności serwerowych – używany i w przeglądarce, i na serwerze.

export type Lang = "pl" // kolejne: "de" | "en" … (musi istnieć messages/<lang>.ts)
export type MarketId = "pl-PL"

export type Market = {
  id: MarketId
  lang: Lang
  country: string // ISO 3166-1 alpha-2
  active: boolean // tylko aktywne rynki są dostępne na stronie
  path: string // prefiks adresu: "" dla PL (bez zmian w adresach), np. "/de" dla kolejnych
  intl: string // locale dla Intl (kwoty, daty)
  currency: "PLN" // waluta (ISO 4217), w Stripe małymi literami
  vat: number // stawka VAT (wartości netto dla Meta i GA = brutto / (1 + vat))
  timeZone: string
  phone: { prefix: string; digits: number } // format telefonu (walidacja, SMS)
  sms: { enabled: boolean; sender: string; ascii: boolean } // SMS: nadawca, bez znaków diakrytycznych
  payMethods: { name: string; file?: string }[] // logotypy pod przyciskiem (to, co Stripe pokazuje w danym kraju)
  stripeLocale: "pl" // język strony/formularza Stripe
  legal: { terms: string; privacy: string } // treści prawne (pliki w content/)
  season?: { text: string; after: string; until: string } // pasek sezonowy (np. Święta) – termin w czasie rynku
}

export const MARKETS: Record<MarketId, Market> = {
  "pl-PL": {
    id: "pl-PL",
    lang: "pl",
    country: "PL",
    active: true,
    path: "",
    intl: "pl-PL",
    currency: "PLN",
    vat: 0.23,
    timeZone: "Europe/Warsaw",
    phone: { prefix: "48", digits: 9 },
    sms: { enabled: true, sender: "BAMBISONG", ascii: true },
    // Oficjalne logotypy (GRAF 8.12 – źródła w kreacje/piosenki-dzieci-widok-d-graf.md). Plik w public/pay/ → logo; brak pliku → plakietka z nazwą.
    payMethods: [
      { name: "BLIK", file: "blik.png" },
      { name: "Przelewy24", file: "przelewy24.png" },
      { name: "Visa", file: "visa.png" },
      { name: "Mastercard", file: "mastercard.svg" },
      { name: "Apple Pay", file: "apple-pay.png" },
      { name: "Google Pay", file: "google-pay.png" },
    ],
    stripeLocale: "pl",
    legal: { terms: "regulamin.md", privacy: "polityka-prywatnosci.md" },
    season: { text: "Zdążysz przed Świętami – zamów do 22.12", after: "Zwykle gotowa w 2 godziny", until: "2026-12-22T23:59:59+01:00" },
  },
}

export const DEFAULT_MARKET: MarketId = "pl-PL"
export const isMarketId = (v: unknown): v is MarketId => typeof v === "string" && v in MARKETS
export const getMarket = (id?: string | null): Market => MARKETS[isMarketId(id) ? id : DEFAULT_MARKET]
/** Rynek bieżącej strony. Dziś zawsze PL; po uruchomieniu kolejnych – z prefiksu adresu (/de …). */
export const currentMarket = (): Market => MARKETS[DEFAULT_MARKET]

/** Wartość netto (Meta, GA): brutto / (1 + VAT rynku), 2 miejsca po przecinku. */
export const netOf = (gross: number, m: Market = currentMarket()) => Math.max(0, Math.round((gross / (1 + m.vat)) * 100) / 100)

/** Kwota z walutą wg rynku: „47 zł”, później „12,99 €”. */
export const money = (v: number, m: Market = currentMarket()) =>
  new Intl.NumberFormat(m.intl, { style: "currency", currency: m.currency, minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v)

/** Data i godzina w strefie rynku (np. „13.12.2026, 08:00”). */
export const dateTimeIn = (d: Date | string, m: Market = currentMarket(), opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) =>
  new Intl.DateTimeFormat(m.intl, { timeZone: m.timeZone, ...opts }).format(new Date(d))
