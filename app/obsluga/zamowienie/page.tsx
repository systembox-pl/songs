import { list } from "@vercel/blob"
import { ITEM_NAMES, getPackage } from "@/lib/catalog"
import { getBrief, getLedger, orderUrl, warsaw } from "@/lib/orders"
import { optionLabel, toCode } from "@/lib/i18n"
import { adminKey, folder, isPhoto } from "@/lib/photos"
import { codeForOrder, listExtras, songKeyOk, uploadUrl } from "@/lib/songs"

export const dynamic = "force-dynamic"
export const metadata = { title: "Zamówienie – obsługa Bambi Song", robots: { index: false, follow: false } }

const TYPE: Record<string, string> = { initial_order: "Pierwotne zamówienie", additional_song: "Kolejna piosenka", package_upgrade: "Rozszerzenie pakietu", additional_story: "Kolejna bajka", individual_addon: "Pojedyncze dodatki" }
const zl = (n: number) => `${n.toFixed(2).replace(".", ",").replace(",00", "")} zł`

// Obsługa: pełny obraz zamówienia (link z Telegrama – klucz jak przy wgrywaniu piosenki).
export default async function Page({ searchParams }: { searchParams: Promise<{ o?: string; k?: string }> }) {
  const { o = "", k = "" } = await searchParams
  if (!songKeyOk(o, k)) return <main style={{ padding: 24 }}>Brak dostępu – otwórz link z Telegrama.</main>
  const l = await getLedger(o)
  if (!l) return <main style={{ padding: 24 }}>Brak zamówienia {o} w rejestrze (zamówienia sprzed 12.12 – dane w Stripe i na Telegramie).</main>
  const host = "https://www.bambisong.com"
  const code = await codeForOrder(o)
  const extras = code ? await listExtras(code) : []
  const photos = l.items.includes("video") ? (await list({ prefix: folder(o), limit: 100 })).blobs.filter((b) => isPhoto(b.pathname)).length : 0
  const total = l.txs.reduce((s, t) => s + t.amount, 0)
  const brief = await getBrief(l.order)
  const missing = [
    !code ? "piosenka (nie wgrana)" : "",
    ...(["version2", "poster", "card", "lyrics"] as const).filter((x) => l.items.includes(x) && !extras.some((e) => e.kind === x)).map((x) => ITEM_NAMES[x].toLowerCase()),
    l.items.includes("video") && !photos ? "zdjęcia do teledysku (klient)" : "",
  ].filter(Boolean)
  const cell = { padding: "6px 8px", borderBottom: "1px solid #eee", textAlign: "left" as const, verticalAlign: "top" as const }
  return (
    <main style={{ padding: 20, maxWidth: 860, margin: "0 auto", fontSize: 15, lineHeight: 1.45 }}>
      <h1 className="h2">Zamówienie {l.order}</h1>
      <p>
        Pakiet pierwotny: <b>{getPackage(l.basePackage).name}</b> · aktualny: <b>{getPackage(l.package).name}</b> · opłacono łącznie: <b>{zl(total)}</b>
        <br />Dla: <b>{l.kidM}</b> ({l.kidD}) · od: {l.fromD || "–"} · okazja: {l.occ || "–"} · styl: {l.style || "–"}
        <br />Opłacono: {warsaw(l.paidAt)} · <b>termin piosenki: {warsaw(l.deliverBy)}</b>
        {l.parent && <><br />Kolejna piosenka do zamówienia {l.parent}</>}
      </p>
      {missing.length > 0 ? <p style={{ color: "#B3261E", fontWeight: 700 }}>Brakuje: {missing.join(", ")}</p> : <p style={{ color: "#1B7F3B", fontWeight: 700 }}>Wszystkie materiały są na miejscu.</p>}
      <p>
        <a className="link" href={uploadUrl(host, l.order) + `&d=${encodeURIComponent(l.kidD)}&f=${encodeURIComponent(l.fromD)}&s=${encodeURIComponent(l.txs[0]?.id ?? "")}&p=${l.package}`}>🎶 Wgraj piosenkę i dodatki</a>
        {code && <> · <a className="link" href={`/piosenka/${code}`}>strona piosenki</a></>}
        {l.items.includes("video") && <> · <a className="link" href={`/zdjecia/podglad?o=${l.order}&k=${adminKey(l.order)}`}>📷 zdjęcia ({photos})</a></>}
        {" · "}<a className="link" href={orderUrl("", l.order)}>widok klienta</a>
      </p>

      <h2 className="h2" style={{ fontSize: 20, marginTop: 18 }}>Personalizacja piosenki (z chwili płatności)</h2>
      {brief ? (
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <tbody>{brief.lines.map(([a, b]) => <tr key={a}><td style={{ ...cell, width: 130, fontWeight: 700 }}>{a}</td><td style={cell}>{b}</td></tr>)}</tbody>
        </table>
      ) : <p className="muted">Brak zapisu (zamówienie sprzed 12.12) – szczegóły w leadzie na Telegramie.</p>}

      <h2 className="h2" style={{ fontSize: 20, marginTop: 18 }}>Produkty</h2>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr><th style={cell}>Produkt</th><th style={cell}>Dla</th><th style={cell}>Status</th></tr></thead>
        <tbody>
          {l.items.map((x) => (
            <tr key={x}>
              <td style={cell}>{ITEM_NAMES[x]}{l.singlePaid[x] ? ` (dokupione osobno, ${zl(l.singlePaid[x] as number)})` : ""}</td>
              <td style={cell}>{l.kidM}</td>
              <td style={cell}>{x === "song" ? (code ? "wgrana" : "do zrobienia") : ["version2", "poster", "card", "lyrics"].includes(x) ? (extras.some((e) => e.kind === x) ? "wgrany" : "do zrobienia") : x === "video" ? (photos ? `zdjęcia: ${photos}` : "czeka na zdjęcia") : "do zrobienia (3 dni rob.)"}</td>
            </tr>
          ))}
          {l.tales.map((t) => (
            <tr key={t.id}>
              <td style={cell}>Kolejna bajka {t.id}{t.theme ? <><br /><span className="muted">motyw: {t.theme}</span></> : null}</td>
              <td style={cell}>{t.name}{t.who === "other" ? ` (inne dziecko${t.sex ? `, ${optionLabel("sex", toCode("sex", t.sex), "pl")}` : ""}${t.age ? `, ${t.age} l.` : ""})` : " (to samo dziecko)"}</td>
              <td style={cell}>{t.status}</td>
            </tr>
          ))}
          {l.songs.map((x) => (
            <tr key={x.order}><td style={cell}>Kolejna piosenka – osobne zamówienie {x.order}</td><td style={cell}>{x.kid}</td><td style={cell}>osobna realizacja</td></tr>
          ))}
        </tbody>
      </table>

      <h2 className="h2" style={{ fontSize: 20, marginTop: 18 }}>Transakcje</h2>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr><th style={cell}>Data</th><th style={cell}>Typ</th><th style={cell}>Produkty</th><th style={cell}>Kwota</th><th style={cell}>Stripe</th></tr></thead>
        <tbody>
          {l.txs.map((t) => (
            <tr key={t.id}>
              <td style={cell}>{warsaw(t.paidAt)}</td>
              <td style={cell}>{TYPE[t.type] ?? t.type}{t.duplicate ? <b style={{ color: "#B3261E" }}> – DUBEL, sprawdź zwrot</b> : null}</td>
              <td style={cell}>{t.items.map((x) => ITEM_NAMES[x]).join(", ") || (t.type === "additional_story" ? "bajka" : "–")}</td>
              <td style={cell}>{zl(t.amount)}</td>
              <td style={cell}><code style={{ fontSize: 12 }}>{t.order}</code><br /><code style={{ fontSize: 11 }}>{t.pi}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}
