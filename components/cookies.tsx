"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { captureFbclid, loadPixel } from "@/lib/meta-client"
import { gaConsent, loadGA } from "@/lib/ga-client"

const KEY = "bs-cookies"
const CLARITY_ID = "zp9d5z6492"

function loadClarity() {
  if (document.getElementById("clarity-js")) return
  const w = window as unknown as { clarity?: { (...a: unknown[]): void; q?: unknown[] } }
  w.clarity =
    w.clarity ||
    function (...args: unknown[]) {
      ;(w.clarity!.q = w.clarity!.q || []).push(args)
    }
  const s = document.createElement("script")
  s.id = "clarity-js"
  s.async = true
  s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`
  document.head.appendChild(s)
}

type Prefs = { a: boolean; m: boolean } // analityczne (Clarity), marketingowe (piksel Meta)

function readPrefs(): Prefs | null {
  try {
    const v = localStorage.getItem(KEY)
    if (!v) return null
    if (v === "yes") return { a: true, m: true } // starszy zapis
    if (v === "no") return { a: false, m: false }
    const p = JSON.parse(v)
    return { a: !!p.a, m: !!p.m }
  } catch {
    return null
  }
}

const CATS: { k: keyof Prefs | "n"; name: string; desc: string }[] = [
  { k: "n", name: "Niezbędne", desc: "Zapamiętują odpowiedzi i zamówienie, zabezpieczają płatność. Bez nich strona nie działa." },
  { k: "a", name: "Analityczne", desc: "Pokazują nam, jak korzystasz ze strony, żebyśmy mogli ją ulepszać." },
  { k: "m", name: "Marketingowe", desc: "Pozwalają mierzyć skuteczność reklam i pokazywać Ci nasze reklamy." },
]

/** Baner cookies: niezbędne zawsze, analityczne i marketingowe (Clarity, piksel Meta) dopiero po zgodzie – lista narzędzi w polityce prywatności pkt 8. */
export function CookieConsent({ pixelId = "", gaId = "" }: { pixelId?: string; gaId?: string }) {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>({ a: false, m: false })
  const box = useRef<HTMLDivElement>(null)

  // Baner jest u góry; treść strony przesuwa się o jego wysokość, więc przyciski na dole są zawsze widoczne.
  useEffect(() => {
    const root = document.documentElement
    const el = box.current
    if (!open || !el) {
      root.style.setProperty("--cookie-h", "0px")
      return
    }
    const set = () => root.style.setProperty("--cookie-h", `${el.offsetHeight + 16}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.setProperty("--cookie-h", "0px")
    }
  }, [open, custom])

  useEffect(() => {
    captureFbclid() // identyfikator kliknięcia w reklamę – do zdarzeń z serwera (polityka pkt 8a)
    const p = readPrefs()
    loadGA(gaId, p) // GA działa zawsze; bez zgody – pomiar bez cookies (Consent Mode v2)
    if (p) {
      setPrefs(p)
      if (p.a) loadClarity()
      if (p.m) loadPixel(pixelId)
    } else setOpen(true)
    const reopen = () => {
      setPrefs(readPrefs() ?? { a: false, m: false })
      setCustom(true)
      setOpen(true)
    }
    document.addEventListener("bs-cookies", reopen)
    return () => document.removeEventListener("bs-cookies", reopen)
  }, [pixelId, gaId])

  const save = (next: Prefs) => {
    const prev = readPrefs()
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
    setPrefs(next)
    gaConsent(next)
    setOpen(false)
    setCustom(false)
    if ((prev?.a && !next.a) || (prev?.m && !next.m)) return window.location.reload() // wycofanie zgody – zatrzymanie skryptów
    if (next.a) loadClarity()
    if (next.m) loadPixel(pixelId)
  }

  if (!open) return null
  const small = { flex: 1, minHeight: 40, fontSize: 14 }
  return (
    <div ref={box} className="cookie" role="dialog" aria-label="Pliki cookies">
      {!custom ? (
        <>
          <div>
            Używamy cookies niezbędnych, a za Twoją zgodą także analitycznych i marketingowych.{" "}
            <Link href="/polityka-prywatnosci" className="link u">Więcej</Link>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn-outline" style={small} onClick={() => setCustom(true)}>Dopasuj</button>
            <button className="btn" style={small} onClick={() => save({ a: true, m: true })}>Akceptuję</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ fontWeight: 800, fontSize: 15 }}>Ustawienia cookies</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {CATS.map((c) => {
              const on = c.k === "n" ? true : prefs[c.k]
              return (
                <label key={c.k} style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: c.k === "n" ? "default" : "pointer" }}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={c.k === "n"}
                    onChange={(e) => c.k !== "n" && setPrefs((p) => ({ ...p, [c.k]: e.target.checked }))}
                    style={{ width: 20, height: 20, marginTop: 1, accentColor: "var(--btn)", flexShrink: 0 }}
                  />
                  <span>
                    <b>{c.name}</b>
                    {c.k === "n" && <span className="muted"> · zawsze włączone</span>}
                    <br />
                    <span className="muted">{c.desc}</span>
                  </span>
                </label>
              )
            })}
          </div>
          <Link href="/polityka-prywatnosci" className="link u" style={{ fontSize: 13 }}>Polityka prywatności – lista narzędzi</Link>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn-outline" style={small} onClick={() => save(prefs)}>Zapisz wybór</button>
            <button className="btn" style={small} onClick={() => save({ a: true, m: true })}>Akceptuję wszystkie</button>
          </div>
        </>
      )}
    </div>
  )
}

export const openCookieSettings = () => document.dispatchEvent(new Event("bs-cookies"))
