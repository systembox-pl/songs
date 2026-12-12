"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { IMG } from "@/lib/content"
import { gaEvent } from "@/lib/ga-client"
import { Footer } from "./ui"

type Pick = { id: string; file: File; url: string }
const MAX_SIDE = 2000

/** Pomniejszenie w przeglądarce do JPEG (maks. 2000 px) – przy okazji usuwa metadane (EXIF, GPS). HEIC z iPhone'a Safari odczytuje sam. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
    const c = document.createElement("canvas")
    c.width = Math.round(bmp.width * scale)
    c.height = Math.round(bmp.height * scale)
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height)
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85))
    if (out) return out
  } catch {
    /* przeglądarka nie odczyta pliku (np. HEIC poza Safari) – wysyłamy oryginał */
  }
  return file
}

const plural = (n: number) => (n === 1 ? "zdjęcie" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "zdjęcia" : "zdjęć")

export function Photos() {
  const params = useSearchParams()
  const o = params.get("o") ?? ""
  const k = params.get("k") ?? ""
  const s = params.get("s") ?? ""
  const qs = o ? `o=${encodeURIComponent(o)}&k=${encodeURIComponent(k)}` : `s=${encodeURIComponent(s)}`
  const back = o ? `/dziekujemy?o=${encodeURIComponent(o)}&k=${encodeURIComponent(k)}` : "/"
  const [info, setInfo] = useState<{ state: "loading" | "ok" | "bad" | "test"; max: number; kid: string }>({ state: "loading", max: 10, kid: "" })
  const [saved, setSaved] = useState<string[]>([])
  const [picks, setPicks] = useState<Pick[]>([])
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [msg, setMsg] = useState("")
  const [err, setErr] = useState("")
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (params.get("test") === "1") return setInfo({ state: "test", max: 10, kid: "" })
    fetch(`/api/zdjecia?${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.ok) return setInfo({ state: "bad", max: 10, kid: "" })
        setInfo({ state: "ok", max: d.max, kid: d.kid })
        setSaved(d.photos ?? [])
        if ((d.photos ?? []).length) setAgree(true)
      })
      .catch(() => setInfo({ state: "bad", max: 10, kid: "" }))
  }, [params, qs])

  const free = info.max - saved.length - picks.length

  const add = (files: FileList | null) => {
    if (!files) return
    const all = Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name))
    const list = all.slice(0, Math.max(0, free))
    setPicks((p) => [...p, ...list.map((file) => ({ id: `${file.name}-${file.size}-${Math.random()}`, file, url: URL.createObjectURL(file) }))])
    setMsg("")
    setErr(all.length > list.length ? `Możesz dodać maksymalnie ${info.max} zdjęć.` : "")
  }

  const send = async () => {
    if (!agree) return setErr("Zaznacz zgodę, żebyśmy mogli użyć zdjęć w teledysku.")
    setBusy(true)
    setErr("")
    setMsg("")
    let ok = 0
    const added: string[] = []
    for (let i = 0; i < picks.length; i++) {
      setProgress(i)
      try {
        const body = await shrink(picks[i].file)
        const type = body.type || (/\.heic$/i.test(picks[i].file.name) ? "image/heic" : "image/jpeg")
        const res = await fetch(`/api/zdjecia?${qs}`, { method: "POST", headers: { "Content-Type": type }, body })
        const d = await res.json().catch(() => ({}))
        if (res.ok && d.id) {
          ok++
          added.push(d.id)
        }
      } catch {
        /* liczymy niepowodzenia niżej */
      }
    }
    setProgress(picks.length)
    setSaved((x) => [...x, ...added])
    if (ok) {
      await fetch(`/api/zdjecia/gotowe?${qs}`, { method: "POST" }).catch(() => null)
      gaEvent("video_photos_uploaded", { count: ok, order_id: o || undefined })
    }
    setPicks([])
    setBusy(false)
    if (ok < picks.length) setErr(`Nie udało się wysłać ${picks.length - ok} z ${picks.length} zdjęć. Spróbuj dodać je jeszcze raz.`)
    else setMsg(`Zapisaliśmy ${ok} ${plural(ok)}. ✅`)
  }

  const remove = async (id: string) => {
    if (!confirm("Usunąć to zdjęcie z teledysku?")) return
    const res = await fetch(`/api/zdjecia?${qs}&id=${encodeURIComponent(id)}`, { method: "DELETE" })
    const d = await res.json().catch(() => ({}))
    if (res.ok) setSaved(d.photos ?? saved.filter((x) => x !== id))
    else setErr("Nie udało się usunąć zdjęcia. Spróbuj jeszcze raz.")
  }

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= saved.length) return
    const next = [...saved]
    ;[next[i], next[j]] = [next[j], next[i]]
    setSaved(next)
    await fetch(`/api/zdjecia?${qs}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: next }) }).catch(() => null)
  }

  const thumb = (id: string) => `/api/zdjecia/moje?${qs}&id=${encodeURIComponent(id)}`
  const small = { position: "absolute", width: 34, height: 34, borderRadius: "50%", border: 0, background: "rgba(30,33,64,.75)", color: "#fff", fontWeight: 800, fontSize: 15, lineHeight: 1 } as const

  return (
    <div className="page">
      <header style={{ padding: "16px 24px", textAlign: "center" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </header>
      <main style={{ padding: "0 20px 28px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMG.video} alt="" width={120} height={70} style={{ width: 120, height: "auto" }} />
          <h1 className="h1" style={{ fontSize: 28 }}>Zdjęcia do teledysku</h1>
          <p style={{ margin: 0, fontSize: 15.5 }} className="muted">
            Wybierz do {info.max} ulubionych zdjęć{info.kid ? ` – ${info.kid}` : ""}, Wy razem, ulubione miejsca. Połączymy je z piosenką. Kolejność ustawisz strzałkami.
          </p>
        </div>

        {info.state === "loading" && <p className="note">Sprawdzamy zamówienie…</p>}
        {info.state === "bad" && <p className="err">Ten link jest nieaktywny albo zamówienie nie zawiera teledysku. Napisz do nas, a pomożemy.</p>}
        {info.state === "test" && <p className="err">Tryb testowy – bez płatności nie można dodać zdjęć.</p>}

        {info.state === "ok" && (
          <>
            {saved.length > 0 && (
              <section aria-label="Zapisane zdjęcia" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontSize: 15 }}>Zapisane: {saved.length} z {info.max}</b>
                <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                  {saved.map((id, i) => (
                    <li key={id} style={{ position: "relative" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb(id)} alt={`Zdjęcie ${i + 1}`} loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 12, display: "block", background: "var(--cream)" }} />
                      <span style={{ position: "absolute", left: 6, top: 6, minWidth: 22, height: 22, borderRadius: 11, background: "#fff", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                      <button onClick={() => remove(id)} aria-label={`Usuń zdjęcie ${i + 1}`} style={{ ...small, top: 4, right: 4 }}>×</button>
                      {i > 0 && <button onClick={() => move(i, -1)} aria-label={`Przesuń zdjęcie ${i + 1} wcześniej`} style={{ ...small, bottom: 4, left: 4 }}>‹</button>}
                      {i < saved.length - 1 && <button onClick={() => move(i, 1)} aria-label={`Przesuń zdjęcie ${i + 1} później`} style={{ ...small, bottom: 4, right: 4 }}>›</button>}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {picks.length > 0 && (
              <section aria-label="Do wysłania" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <b style={{ fontSize: 15 }}>Do wysłania: {picks.length}</b>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                  {picks.map((p, i) => (
                    <div key={p.id} style={{ position: "relative" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={`Nowe zdjęcie ${i + 1}`} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 12, opacity: busy && i >= progress ? 0.45 : 1 }} />
                      {!busy && <button onClick={() => setPicks((x) => x.filter((y) => y.id !== p.id))} aria-label={`Usuń nowe zdjęcie ${i + 1}`} style={{ ...small, top: 4, right: 4 }}>×</button>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {busy && (
              <div role="progressbar" aria-valuemin={0} aria-valuemax={picks.length} aria-valuenow={progress} aria-label="Wysyłanie zdjęć" style={{ height: 8, borderRadius: 4, background: "var(--cream)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${Math.round((progress / Math.max(1, picks.length)) * 100)}%`, background: "var(--mint)", transition: "width .3s" }} />
              </div>
            )}

            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = "" }} />
            {free > 0 && !busy && (
              <button className={picks.length ? "btn-outline" : "btn"} onClick={() => input.current?.click()}>
                {picks.length || saved.length ? `+ Dodaj zdjęcia (zostało ${free})` : "Wybierz zdjęcia"}
              </button>
            )}

            {picks.length > 0 && (
              <>
                <label className="check" style={{ fontSize: 14 }}>
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>
                    Mam prawo do przesłanych zdjęć i zgadzam się na ich użycie w teledysku. Rozumiem, że teledysk będzie na YouTube jako film <b>niepubliczny</b> – to nie jest film prywatny: każdy, kto ma link, może go obejrzeć i przekazać dalej.
                  </span>
                </label>
                <button className="btn" onClick={send} disabled={busy}>
                  {busy ? `Wysyłam ${Math.min(progress + 1, picks.length)} z ${picks.length}…` : `Wyślij ${picks.length} ${plural(picks.length)}`}
                </button>
              </>
            )}
            {msg && <div className="note" role="status" style={{ color: "#1B7F3B" }}>{msg}</div>}
            {err && <div className="err" role="alert">{err}</div>}
            <p style={{ margin: 0, fontSize: 13.5, textAlign: "center" }} className="muted">
              Zdjęcia widzi tylko osoba, która robi film. Nie publikujemy ich osobno. Usuwamy je po 30 dniach od dostarczenia teledysku. Możesz wrócić tu później z linku w e-mailu.
            </p>
            {o && <Link href={back} className="link u" style={{ alignSelf: "center", fontSize: 15, minHeight: 44, display: "inline-flex", alignItems: "center" }}>Wróć do zamówienia</Link>}
          </>
        )}
      </main>
      <Footer compact />
    </div>
  )
}
