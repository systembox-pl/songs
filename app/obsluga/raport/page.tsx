import { timingSafeEqual } from "node:crypto"
import { getPackage, type PackageId } from "@/lib/catalog"
import { listLedgers } from "@/lib/orders"

export const dynamic = "force-dynamic"
export const metadata = { title: "Raport sprzedaży – Bambi Song", robots: { index: false, follow: false } }

const zl = (n: number) => `${n.toFixed(2).replace(".", ",")} zł`
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1).replace(".", ",")}%` : "–")

/*
 * KPI z rejestru zamówień (od 12.12.2026). Dostęp: ?k=<REPORT_KEY> – klucz ustawia Jerzy w Vercelu (zmienna REPORT_KEY).
 * Pierwotne zamówienia = rejestry bez „parent”. Upselle = transakcje dodatkowe + kolejne piosenki (nie liczą się jako nowi klienci).
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string; od?: string }> }) {
  const { k = "", od = "" } = await searchParams
  const want = process.env.REPORT_KEY ?? ""
  if (!want || k.length !== want.length || !timingSafeEqual(Buffer.from(k), Buffer.from(want))) return <main style={{ padding: 24 }}>Brak dostępu (ustaw REPORT_KEY w Vercelu i otwórz /obsluga/raport?k=…).</main>
  const from = /^\d{4}-\d{2}-\d{2}$/.test(od) ? new Date(od).getTime() : 0
  const all = (await listLedgers()).filter((l) => new Date(l.createdAt).getTime() >= from)
  const primary = all.filter((l) => !l.parent)
  const extraSongs = all.filter((l) => l.parent)
  const initialTx = primary.flatMap((l) => l.txs.filter((t) => t.type === "initial_order"))
  const upsellTx = [...all.flatMap((l) => l.txs.filter((t) => t.type !== "initial_order" && t.type !== "additional_song")), ...extraSongs.flatMap((l) => l.txs.filter((t) => t.type === "additional_song"))]
  const rev0 = initialTx.reduce((s, t) => s + t.amount, 0)
  const revU = upsellTx.reduce((s, t) => s + t.amount, 0)
  const buyers = primary.filter((l) => l.txs.some((t) => t.type !== "initial_order") || l.songs.length > 0).length
  const upgraders = primary.filter((l) => l.txs.some((t) => t.type === "package_upgrade")).length
  const byOffer = new Map<string, { n: number; rev: number }>()
  for (const t of upsellTx) {
    const key = t.type === "additional_song" ? "next_song" : t.offer || t.type
    const x = byOffer.get(key) ?? { n: 0, rev: 0 }
    byOffer.set(key, { n: x.n + 1, rev: x.rev + t.amount })
  }
  const byPkg = (["basic", "gift", "premium"] as PackageId[]).map((p) => {
    const ls = primary.filter((l) => l.basePackage === p)
    const r0 = ls.reduce((s, l) => s + l.txs.filter((t) => t.type === "initial_order").reduce((a, t) => a + t.amount, 0), 0)
    const rU = ls.reduce((s, l) => s + l.txs.filter((t) => t.type !== "initial_order").reduce((a, t) => a + t.amount, 0), 0)
    return { p, n: ls.length, r0, rU, up: ls.filter((l) => l.txs.length > 1 || l.songs.length).length }
  })
  const cell = { padding: "6px 10px", borderBottom: "1px solid #eee", textAlign: "left" as const }
  const rows: [string, string][] = [
    ["Pierwotne zamówienia", String(primary.length)],
    ["Przychód z pierwotnych zamówień", zl(rev0)],
    ["Średnia wartość pierwotnego zamówienia", zl(primary.length ? rev0 / primary.length : 0)],
    ["Dodatkowe transakcje (upselle, w tym kolejne piosenki)", String(upsellTx.length)],
    ["Przychód z upselli", zl(revU)],
    ["Średnia wartość upsella", zl(upsellTx.length ? revU / upsellTx.length : 0)],
    ["Klienci kupujący dodatkowo", `${buyers} (${pct(buyers, primary.length)})`],
    ["Klienci rozszerzający pakiet", `${upgraders} (${pct(upgraders, primary.length)})`],
    ["Łączny przychód", zl(rev0 + revU)],
    ["Łączna wartość zakupów na pierwotne zamówienie", zl(primary.length ? (rev0 + revU) / primary.length : 0)],
  ]
  return (
    <main style={{ padding: 20, maxWidth: 760, margin: "0 auto", fontSize: 15 }}>
      <h1 className="h2">Raport sprzedaży{from ? ` od ${od}` : ""}</h1>
      <p className="muted">Kwoty brutto z rejestru zamówień (od 12.12.2026). Filtr daty: dopisz &od=RRRR-MM-DD.</p>
      <table style={{ borderCollapse: "collapse", width: "100%" }}><tbody>{rows.map(([a, b]) => <tr key={a}><td style={cell}>{a}</td><td style={{ ...cell, fontWeight: 800 }}>{b}</td></tr>)}</tbody></table>
      <h2 className="h2" style={{ fontSize: 20, marginTop: 18 }}>Skuteczność ofert</h2>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr><th style={cell}>Oferta</th><th style={cell}>Zakupy</th><th style={cell}>Przychód</th></tr></thead>
        <tbody>{[...byOffer.entries()].map(([o, x]) => <tr key={o}><td style={cell}>{o}</td><td style={cell}>{x.n}</td><td style={cell}>{zl(x.rev)}</td></tr>)}</tbody>
      </table>
      <h2 className="h2" style={{ fontSize: 20, marginTop: 18 }}>Wg pierwotnego pakietu</h2>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr><th style={cell}>Pakiet</th><th style={cell}>Zamówienia</th><th style={cell}>Przychód pierwotny</th><th style={cell}>Upselle</th><th style={cell}>% z dokupieniem</th></tr></thead>
        <tbody>{byPkg.map((x) => <tr key={x.p}><td style={cell}>{getPackage(x.p).name}</td><td style={cell}>{x.n}</td><td style={cell}>{zl(x.r0)}</td><td style={cell}>{zl(x.rU)}</td><td style={cell}>{pct(x.up, x.n)}</td></tr>)}</tbody>
      </table>
      <p className="muted" style={{ marginTop: 12 }}>Źródło pozyskania (UTM/kampania) – w Meta i GA4; rejestr go nie zapisuje.</p>
    </main>
  )
}
