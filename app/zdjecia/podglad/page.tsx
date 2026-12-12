import { list } from "@vercel/blob"
import { ORDER_FILE, adminOk, folder, isPhoto } from "@/lib/photos"
import { get } from "@vercel/blob"

export const dynamic = "force-dynamic"
export const metadata = { title: "Zdjęcia do teledysku – obsługa", robots: { index: false, follow: false } }

// Podgląd dla obsługi (link z Telegrama). Bez klucza – brak dostępu.
export default async function Page({ searchParams }: { searchParams: Promise<{ o?: string; k?: string }> }) {
  const { o, k } = await searchParams
  if (!adminOk(o ?? null, k ?? null)) return <main style={{ padding: 24 }}>Brak dostępu.</main>
  const all = (await list({ prefix: folder(o as string), limit: 100 })).blobs.filter((b) => isPhoto(b.pathname))
  let seq: string[] = []
  try {
    const r = await get(`${folder(o as string)}${ORDER_FILE}`, { access: "private", useCache: false })
    if (r?.statusCode === 200 && r.stream) seq = JSON.parse(await new Response(r.stream).text())
  } catch {
    /* bez kolejności */
  }
  const pos = (p: string) => { const i = seq.indexOf(p.split("/").pop() ?? ""); return i < 0 ? 1000 : i }
  const blobs = all.sort((a, b) => pos(a.pathname) - pos(b.pathname))
  const src = (p: string, dl = false) => `/api/zdjecia/plik?o=${o}&k=${k}&p=${encodeURIComponent(p)}${dl ? "&pobierz=1" : ""}`
  return (
    <main style={{ padding: 20, maxWidth: 900, margin: "0 auto" }}>
      <h1 className="h2">Zdjęcia do teledysku – {o}</h1>
      <p className="muted">{blobs.length} zdj. w kolejności ustawionej przez klienta · kliknij zdjęcie, żeby pobrać.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
        {blobs.map((b, i) => (
          <a key={b.pathname} href={src(b.pathname, true)} title={`${i + 1}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src(b.pathname)} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 12 }} />
          </a>
        ))}
      </div>
    </main>
  )
}
