"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { IMG } from "@/lib/content"
import { Footer } from "./ui"

type Pick = { id: string; file: File; url: string }
const MAX_SIDE = 2000

/** Pomniejszenie zdjęcia w przeglądarce (JPEG, maks. 2000 px). Gdy przeglądarka nie odczyta pliku – wysyłamy oryginał. */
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
    /* np. HEIC w przeglądarce bez obsługi */
  }
  return file
}

export function Photos() {
  const params = useSearchParams()
  const s = params.get("s") ?? ""
  const [info, setInfo] = useState<{ state: "loading" | "ok" | "bad" | "test"; count: number; max: number; kid: string }>({ state: "loading", count: 0, max: 10, kid: "" })
  const [picks, setPicks] = useState<Pick[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState("")
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (params.get("test") === "1") return setInfo({ state: "test", count: 0, max: 10, kid: "" })
    fetch(`/api/zdjecia?s=${encodeURIComponent(s)}`)
      .then((r) => r.json())
      .then((d) => setInfo(d.ok ? { state: "ok", count: d.count, max: d.max, kid: d.kid } : { state: "bad", count: 0, max: 10, kid: "" }))
      .catch(() => setInfo({ state: "bad", count: 0, max: 10, kid: "" }))
  }, [params, s])

  const free = info.max - info.count - picks.length

  const add = (files: FileList | null) => {
    if (!files) return
    const list = Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)).slice(0, Math.max(0, free))
    setPicks((p) => [...p, ...list.map((file) => ({ id: `${file.name}-${file.size}-${Math.random()}`, file, url: URL.createObjectURL(file) }))])
    if (Array.from(files).length > list.length) setErr(`Możesz dodać maksymalnie ${info.max} zdjęć.`)
    else setErr("")
  }

  const send = async () => {
    setBusy(true)
    setErr("")
    let ok = 0
    for (let i = 0; i < picks.length; i++) {
      setProgress(i)
      try {
        const body = await shrink(picks[i].file)
        const type = body.type || (/\.heic$/i.test(picks[i].file.name) ? "image/heic" : "image/jpeg")
        const res = await fetch(`/api/zdjecia?s=${encodeURIComponent(s)}`, { method: "POST", headers: { "Content-Type": type }, body })
        if (res.ok) ok++
      } catch {
        /* liczymy niepowodzenia niżej */
      }
    }
    setProgress(picks.length)
    if (ok) await fetch(`/api/zdjecia/gotowe?s=${encodeURIComponent(s)}`, { method: "POST" }).catch(() => null)
    if (ok < picks.length) {
      setErr(`Nie udało się wysłać ${picks.length - ok} z ${picks.length} zdjęć. Spróbuj dodać je jeszcze raz.`)
      setInfo((x) => ({ ...x, count: x.count + ok }))
      setPicks([])
      setBusy(false)
      return
    }
    setInfo((x) => ({ ...x, count: x.count + ok }))
    setPicks([])
    setBusy(false)
    setDone(true)
  }

  return (
    <div className="page">
      <header style={{ padding: "16px 24px" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </header>
      <main style={{ padding: "0 24px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMG.video} alt="" width={120} height={70} style={{ width: 120, height: "auto" }} />
          <h1 className="h1" style={{ fontSize: 30 }}>{done ? "Mamy zdjęcia, robimy film" : "Dodaj zdjęcia do teledysku"}</h1>
          <p style={{ margin: 0 }} className="muted">
            {done
              ? "Dziękujemy! Teledysk wyślemy e-mailem i SMS-em, gdy będzie gotowy. Film jest niepubliczny – zobaczy go tylko ten, komu wyślesz link."
              : `Do ${info.max} zdjęć – ${info.kid || "dziecko"}, Wy razem, ulubione miejsca. Film zrobimy, gdy dodasz zdjęcia.`}
          </p>
        </div>

        {info.state === "loading" && <p className="note">Sprawdzamy zamówienie…</p>}
        {info.state === "bad" && <p className="err">Ten link jest nieaktywny albo zamówienie nie zawiera teledysku. Napisz do nas, a pomożemy.</p>}
        {info.state === "test" && <p className="err">Tryb testowy – bez płatności nie można dodać zdjęć.</p>}

        {info.state === "ok" && !done && (
          <>
            {info.count > 0 && <p className="note">Dodane wcześniej: {info.count} z {info.max}</p>}
            {picks.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                {picks.map((p, i) => (
                  <div key={p.id} style={{ position: "relative" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Zdjęcie ${i + 1}`} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 12, opacity: busy && i >= progress ? 0.5 : 1 }} />
                    {!busy && (
                      <button onClick={() => setPicks((x) => x.filter((y) => y.id !== p.id))} aria-label={`Usuń zdjęcie ${i + 1}`} style={{ position: "absolute", top: 4, right: 4, width: 32, height: 32, borderRadius: "50%", border: 0, background: "rgba(30,33,64,.75)", color: "#fff", fontWeight: 800 }}>
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = "" }} />
            {free > 0 && !busy && (
              <button className={picks.length ? "btn-outline" : "btn"} onClick={() => input.current?.click()}>
                {picks.length ? `+ Dodaj więcej (zostało ${free})` : "Wybierz zdjęcia"}
              </button>
            )}
            {picks.length > 0 && (
              <button className="btn" onClick={send} disabled={busy}>
                {busy ? `Wysyłam ${Math.min(progress + 1, picks.length)} z ${picks.length}…` : `Wyślij ${picks.length} ${picks.length === 1 ? "zdjęcie" : picks.length < 5 ? "zdjęcia" : "zdjęć"}`}
              </button>
            )}
            {err && <div className="err" role="alert">{err}</div>}
            <p style={{ margin: 0, fontSize: 14, textAlign: "center" }} className="muted">Zdjęcia widzi tylko osoba, która robi film. Nie publikujemy ich.</p>
          </>
        )}
      </main>
      <Footer compact />
    </div>
  )
}
