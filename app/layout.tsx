import type { Metadata, Viewport } from "next"
import { CookieConsent } from "@/components/cookies"
import { Traffic } from "@/components/traffic"
import { SITE } from "@/lib/seo"
import "./globals.css"

const DESC =
  "Spersonalizowana piosenka dla dziecka z jego imieniem, tym, co lubi, i Twoimi słowami. Wyjątkowy prezent na urodziny, Święta czy na dobranoc – od 47 zł, zwykle gotowa w 2 godziny."

// Indeksowanie włączone 12.12 (decyzja Jerzego). Strony z danymi firmy, koszyk, płatność i linki klientów mają noindex we własnych metadanych.
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Piosenka z imieniem dziecka – prezent, do którego będzie wracać latami | Bambi Song",
  description: DESC,
  applicationName: "Bambi Song",
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "Bambi Song",
    title: "Posłuchaj: piosenka, w której dziecko słyszy swoje imię",
    description: DESC,
    images: [{ url: "/img/og.jpg", width: 1200, height: 630, alt: "Bambi Song – piosenka z imieniem Twojego dziecka" }],
  },
  twitter: { card: "summary_large_image", images: ["/img/og.jpg"] },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff9ec",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&family=Nunito:wght@400;600;700;800&display=swap"
        />
      </head>
      <body>
        {children}
        <CookieConsent pixelId={process.env.META_PIXEL_ID ?? ""} gaId={process.env.GA_MEASUREMENT_ID || "G-Z0TT5DLE4S"} />
        <Traffic />
      </body>
    </html>
  )
}
