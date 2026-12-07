import Link from "next/link"
import { Footer } from "@/components/ui"

export const metadata = { title: "Polityka prywatności – Bambi Song" }

export default function Page() {
  return (
    <div className="page">
      <header style={{ padding: "16px 20px" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </header>
      <main style={{ padding: "8px 24px 32px", display: "flex", flexDirection: "column", gap: 14 }}>
        <h1 className="h2">Polityka prywatności</h1>
        <p className="muted">[Treść w przygotowaniu – do uzupełnienia przed startem sprzedaży (prawnik).]</p>
      </main>
      <Footer />
    </div>
  )
}
