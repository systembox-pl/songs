"use client"

import { useState } from "react"

type Init = { forD: string; fromD: string; lyrics: string; code: string }

export function SongUpload({ order, k, sid, initial }: { order: string; k: string; sid: string; initial: Init }) {
  const [forD, setForD] = useState(initial.forD)
  const [fromD, setFromD] = useState(initial.fromD)
  const [lyrics, setLyrics] = useState(initial.lyrics)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [url, setUrl] = useState(initial.code ? `${typeof window !== "undefined" ? window.location.origin : ""}/piosenka/${initial.code}` : "")
  const [copied, setCopied] = useState("")
  const [notify, setNotify] = useState(!!sid)
  const [smsOn, setSmsOn] = useState(!!sid)
  const [smsQueued, setSmsQueued] = useState("")
  const [smsError, setSmsError] = useState("")
  const [emailed, setEmailed] = useState("")
  const [emailError, setEmailError] = useState("")

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr("")
    if (!file && !initial.code) return setErr("Dodaj plik MP3.")
    setBusy(true)
    try {
      const fd = new FormData()
      fd.set("o", order)
      fd.set("k", k)
      fd.set("forD", forD)
      fd.set("fromD", fromD)
      fd.set("lyrics", lyrics)
      if (file) fd.set("mp3", file)
      fd.set("s", sid)
      fd.set("notify", notify ? "1" : "0")
      fd.set("sms", smsOn ? "1" : "0")
      const res = await fetch("/api/piosenka", { method: "POST", body: fd })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.url) throw new Error(d.error || "Nie udało się zapisać piosenki.")
      setUrl(d.url)
      setEmailed(d.emailed || "")
      setEmailError(d.emailError || "")
      setSmsQueued(d.smsQueued || "")
      setSmsError(d.smsError || "")
    } catch (e2) {
      setErr((e2 as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L")
  const sms = url ? plain(`Bambi Song: Piosenka dla ${forD} jest gotowa! Posluchaj i pobierz: ${url} Wesolych Swiat!`) : ""
  const mail = url
    ? `Temat: Piosenka dla ${forD} jest gotowa\n\nDzień dobry!\n\nPiosenka dla ${forD}${fromD ? ` od ${fromD}` : ""} jest gotowa.\nPosłuchaj: ${url}\n\nPod tym samym linkiem pobierzesz plik MP3 i tekst. Link możesz przesłać dalej – zadziała u każdego.\n\nPytania? Odpisz na tego maila.\nZespół Bambi Song`
    : ""
  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied(""), 2000)
    } catch {
      /* ignore */
    }
  }

  const label = { fontWeight: 800, fontSize: 15 } as const
  return (
    <div className="page" style={{ padding: "20px 20px 40px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="logo">Bambi Song · obsługa</div>
      <h1 className="h2">Piosenka do zamówienia {order}</h1>
      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label style={label}>
          Dla kogo (dopełniacz)
          <input className="input" value={forD} onChange={(e) => setForD(e.target.value)} placeholder="np. Oli, Antka, Zosi i Kuby" required />
        </label>
        <label style={label}>
          Od kogo (dopełniacz)
          <input className="input" value={fromD} onChange={(e) => setFromD(e.target.value)} placeholder="np. Mamy, Dziadka" />
        </label>
        <label style={label}>
          Tekst piosenki (znaczniki [Refren] itp. zostaną ukryte)
          <textarea className="input" value={lyrics} onChange={(e) => setLyrics(e.target.value)} rows={12} style={{ minHeight: 220, paddingTop: 12, fontWeight: 400 }} />
        </label>
        <label style={label}>
          Plik MP3 (maks. 4 MB){initial.code ? " – piosenka jest już wgrana; dodaj plik tylko, jeśli chcesz ją podmienić (link zostaje ten sam)" : ""}
          <input type="file" accept="audio/mpeg,.mp3" onChange={(e) => setFile(e.target.files?.[0] ?? null)} style={{ display: "block", marginTop: 6 }} />
        </label>
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15 }}>
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} disabled={!sid} style={{ width: 20, height: 20, marginTop: 2 }} />
          <span>
            <b>Wyślij klientowi e-mail „Piosenka dla … jest gotowa”</b> z linkiem do strony (z kontakt@bambisong.com)
            {!sid && <span className="muted"> – niedostępne: otwórz link z nowego powiadomienia ✅ na Telegramie</span>}
          </span>
        </label>
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15 }}>
          <input type="checkbox" checked={smsOn} onChange={(e) => setSmsOn(e.target.checked)} disabled={!sid} style={{ width: 20, height: 20, marginTop: 2 }} />
          <span>
            <b>Wyślij klientowi SMS z linkiem</b> (nadawca BAMBISONG)
          </span>
        </label>
        {err && <div style={{ color: "#B3261E", fontWeight: 700 }}>{err}</div>}
        <button className="btn" disabled={busy}>{busy ? "Zapisuję…" : initial.code ? (notify || smsOn ? "Zapisz i wyślij klientowi" : "Zapisz zmiany") : "Zapisz i utwórz link"}</button>
      </form>
      {url && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {emailed && <div style={{ color: "#1B7F3B", fontWeight: 800 }}>✅ E-mail wysłany do {emailed}</div>}
          {smsQueued && <div style={{ color: "#1B7F3B", fontWeight: 800 }}>✅ SMS zlecony na {smsQueued} – potwierdzenie przyjdzie na Telegram</div>}
          {smsError && <div style={{ color: "#B3261E", fontWeight: 700 }}>SMS nie wyszedł: {smsError}. Wyślij ręcznie (tekst niżej).</div>}
          {emailError && <div style={{ color: "#B3261E", fontWeight: 700 }}>E-mail nie wyszedł: {emailError}. Wyślij ręcznie (tekst niżej).</div>}
          <div className="head">Link do piosenki</div>
          <a href={url} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all" }}>{url}</a>
          <button className="btn-outline" onClick={() => copy("link", url)}>{copied === "link" ? "Skopiowano" : "Kopiuj link"}</button>
          <div className="head" style={{ marginTop: 6 }}>SMS ({sms.length} znaków)</div>
          <div style={{ fontSize: 14, background: "var(--bg)", padding: 10, borderRadius: 10 }}>{sms}</div>
          <button className="btn-outline" onClick={() => copy("sms", sms)}>{copied === "sms" ? "Skopiowano" : "Kopiuj SMS"}</button>
          {!emailed && <>
          <div className="head" style={{ marginTop: 6 }}>E-mail</div>
          <div style={{ fontSize: 14, background: "var(--bg)", padding: 10, borderRadius: 10, whiteSpace: "pre-wrap" }}>{mail}</div>
          <button className="btn-outline" onClick={() => copy("mail", mail)}>{copied === "mail" ? "Skopiowano" : "Kopiuj e-mail"}</button>
          </>}
        </div>
      )}
    </div>
  )
}
