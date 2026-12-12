import { PACKAGES } from "@/lib/catalog"
import { FAQ } from "@/lib/content"

/** Adres kanoniczny strony (zawsze z www – bez www jest przekierowanie 308). */
export const SITE = "https://www.bambisong.com"

/** Strony, które mają być w Google. Reszta (koszyk, płatność, linki klientów, regulamin i polityka z danymi firmy) ma noindex. */
export const INDEXED = ["/"]

/**
 * Dane strukturalne strony głównej (schema.org): marka, serwis, produkt z cenami pakietów, pytania.
 * Bez danych spółki (decyzja Jerzego 12.12 – dane firmy nie mają trafiać do wyszukiwarki) i bez ocen (nie mamy prawdziwych opinii).
 */
export function homeJsonLd() {
  const prices = PACKAGES.map((p) => p.price)
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE}/#marka`, name: "Bambi Song", url: SITE },
      { "@type": "WebSite", "@id": `${SITE}/#strona`, name: "Bambi Song", url: SITE, inLanguage: "pl-PL", publisher: { "@id": `${SITE}/#marka` } },
      {
        "@type": "Product",
        name: "Piosenka z imieniem dziecka",
        description:
          "Spersonalizowana piosenka dla dziecka z jego imieniem, tym, co lubi, i słowami od bliskich. Plik MP3 z tekstem, wysyłany e-mailem i SMS-em, zwykle w 2 godziny. W pakietach także druga wersja, teledysk, plakat, karta z kodem QR i bajka.",
        image: `${SITE}/img/og.jpg`,
        brand: { "@id": `${SITE}/#marka` },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "PLN",
          lowPrice: Math.min(...prices),
          highPrice: Math.max(...prices),
          offerCount: prices.length,
          availability: "https://schema.org/InStock",
          url: SITE,
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
    ],
  }
}
