import Link from "next/link"
import { Footer } from "@/components/ui"

// noindex, dopóki pierwsze zdanie ma „[kto – do uzupełnienia]” – potem zmienić na index i dodać do app/sitemap.ts.
export const metadata = { title: "Jak powstają piosenki – Bambi Song", robots: { index: false, follow: true } }

// COPY 1.8 – pierwsze zdanie do uzupełnienia przez Jerzego; ostatnie – tylko jeśli każdą piosenkę odsłuchuje człowiek (decyzja 7).
export default function Page() {
  return (
    <div className="page">
      <header style={{ padding: "16px 24px" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </header>
      <main style={{ padding: "8px 24px 32px", display: "flex", flexDirection: "column", gap: 14 }}>
        <h1 className="h2">Jak powstają piosenki</h1>
        <p style={{ margin: 0 }}>
          Bambi Song tworzy [kto – do uzupełnienia]. Tekst i melodię przygotowujemy z pomocą sztucznej inteligencji na podstawie Twoich odpowiedzi, a każdą piosenkę przed wysłaniem odsłuchuje człowiek i sprawdza, czy imię brzmi dobrze.
        </p>
        <Link href="/stworz" className="btn" style={{ marginTop: 10 }}>Stwórz piosenkę dla dziecka</Link>
      </main>
      <Footer />
    </div>
  )
}
