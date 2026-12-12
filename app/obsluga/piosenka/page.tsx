import { SongUpload } from "@/components/song-upload"
import { codeForOrder, getMeta, listExtras, songKeyOk } from "@/lib/songs"

export const dynamic = "force-dynamic"
export const metadata = { title: "Wgraj piosenkę – obsługa Bambi Song", robots: { index: false, follow: false } }

type P = { searchParams: Promise<{ o?: string; k?: string; d?: string; f?: string; s?: string; p?: string }> }

export default async function Page({ searchParams }: P) {
  const q = await searchParams
  const order = q.o ?? ""
  const key = q.k ?? ""
  if (!songKeyOk(order, key))
    return (
      <div className="page" style={{ padding: 24 }}>
        <h1 className="h2">Brak dostępu</h1>
        <p>Otwórz link „Wgraj piosenkę” z powiadomienia o opłaconym zamówieniu na Telegramie.</p>
      </div>
    )
  const code = await codeForOrder(order)
  const meta = code ? await getMeta(code) : null
  const extras = code ? await listExtras(code) : []
  const withExtras = q.p === "gift" || q.p === "premium" || q.p === "extra" || extras.length > 0
  return <SongUpload order={order} k={key} sid={q.s ?? ""} pkg={q.p ?? ""} withExtras={withExtras} have={extras.map((x) => `${x.kind}.${x.ext}`)} initial={{ forD: meta?.forD ?? q.d ?? "", fromD: meta?.fromD ?? q.f ?? "", lyrics: meta?.lyrics ?? "", code: meta?.code ?? "" }} />
}
