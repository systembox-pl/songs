import type { Metadata, Viewport } from "next"
import { CookieConsent } from "@/components/cookies"
import { Traffic } from "@/components/traffic"
import "./globals.css"

export const metadata: Metadata = {
  title: "Piosenka z imieniem dziecka – prezent, do którego będzie wracać latami | Bambi Song",
  description: "Spersonalizowana piosenka dla dziecka: z imieniem, tym, co lubi, i Twoimi słowami. 47 zł, zwykle gotowa w 2 godziny.",
  openGraph: { title: "Posłuchaj: piosenka, w której dziecko słyszy swoje imię", images: ["/img/hero-sluchawki.webp"] },
  // Przed startem marki strona nie jest indeksowana.
  robots: { index: false, follow: false },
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
