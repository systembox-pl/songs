import type { Metadata, Viewport } from "next"
import Script from "next/script"
import "./globals.css"

export const metadata: Metadata = {
  title: "Piosenka z imieniem dziecka – kołysanka, prezent, piosenka na co dzień | Bambi Song",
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
        {/* Microsoft Clarity (nagrania sesji, mapy kliknięć) */}
        <Script id="clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "zp9d5z6492");`}
        </Script>
      </body>
    </html>
  )
}
