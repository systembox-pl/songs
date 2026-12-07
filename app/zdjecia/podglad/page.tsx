import { list } from "@vercel/blob"
import { adminOk, folder } from "@/lib/photos"

export const dynamic = "force-dynamic"
export const metadata = { title: "Zdjęcia do teledysku – obsługa", robots: { index: false, follow: false } }

// Podgląd dla obsługi (link z Telegrama). Bez klucza – brak dostępu.
export default async function Page({ searchParams }: { searchParams: Promise<{ o?: string; k?: string }> }) {
  const { o, k } = await searchParams
  if (!adminOk(o ?? null, k ?? null)) return <main style={{ padding: 24 }}>Brak dostępu.</main>
  const { blobs } = await list({ prefix: folder(o as string), limit: 100 })
  const src = (p: string, dl = false) => `/api/zdjecia/plik?o=${o}&k=${k}&p=${encodeURIComponent(p)}${dl ? "&pobierz=1" : ""}`
  return (
    <main style={{ padding: 20, maxWidth: 900, margin: "0 auto" }}>
      <h1 className="h2">Zdjęcia do teledysku – {o}</h1>
      <p className="muted">{blobs.length} zdj. · kliknij zdjęcie, żeby pobrać.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
        {blobs.map((b) => (
          <a key={b.pathname} href={src(b.pathname, true)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(b.pathname)} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 12 }} />
          </a>
        ))}
      </div>
    </main>
  )
}
