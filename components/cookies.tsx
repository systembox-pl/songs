"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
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

type Prefs = { a: boolean; m: boolean } // analityczne (Clarity, GA z cookies), marketingowe (piksel Meta)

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
  {
    k: "n",
    name: "Niezbędne do działania strony",
    desc: "Zapamiętują odpowiedzi z formularza i Twoje zamówienie, zabezpieczają płatność. Należą tu też podstawowe statystyki odwiedzin bez plików cookies. Bez nich strona nie działa.",
  },
  {
    k: "a",
    name: "Analityczne",
    desc: "Pomagają nam zrozumieć, jak korzystasz ze strony (Google Analytics, Microsoft Clarity), żebyśmy mogli ją ulepszać.",
  },
  {
    k: "m",
    name: "Marketingowe",
    desc: "Pozwalają mierzyć skuteczność naszych reklam i pokazywać je osobom, które nas odwiedziły (piksel Meta – Facebook, Instagram).",
  },
]

/** Na tych stronach okno nie przykrywa treści – żeby dało się przeczytać zasady przed decyzją. */
const READABLE = ["/polityka-prywatnosci", "/regulamin", "/obsluga"]

/**
 * Okno zgody na cookies (wzór dużych sklepów, styl Bambi Song – decyzja Jerzego 12.12):
 * przy pierwszym wejściu przykrywa stronę, dwa przyciski „Dopasuj ustawienia” / „Akceptuję wszystkie”,
 * drugi ekran z kategoriami. Niezbędne zawsze; analityczne i marketingowe dopiero po zgodzie.
 * GA ładuje się zawsze w trybie zgody (bez zgody – pomiar bez cookies). Lista narzędzi: polityka prywatności pkt 8.
 */
export function CookieConsent({ pixelId = "", gaId = "" }: { pixelId?: string; gaId?: string }) {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>({ a: false, m: false })
  const [more, setMore] = useState<string | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const path = usePathname() || "/"
  const modal = !READABLE.some((p) => path.startsWith(p))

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

  // Okno przykrywa stronę: blokada przewijania pod spodem i fokus w oknie.
  useEffect(() => {
    if (!open || !modal) return
    const body = document.body.style
    const prev = body.overflow
    body.overflow = "hidden"
    return () => {
      body.overflow = prev
    }
  }, [open, modal])

  useEffect(() => {
    if (!open) return
    const el = card.current
    if (!el) return
    el.scrollTop = 0
    el.focus({ preventScroll: true }) // fokus na oknie (czytnik ekranu zaczyna od tytułu), bez obwódki na przycisku
    if (!modal) return
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return
      const f = Array.from(el.querySelectorAll<HTMLElement>("button, a[href], input:not([disabled])"))
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", trap)
    return () => document.removeEventListener("keydown", trap)
  }, [open, custom, modal])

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
    setMore(null)
    if ((prev?.a && !next.a) || (prev?.m && !next.m)) return window.location.reload() // wycofanie zgody – zatrzymanie skryptów
    if (next.a) loadClarity()
    if (next.m) loadPixel(pixelId)
  }

  if (!open) return null
  const all = { a: true, m: true }

  return (
    <div className={modal ? "cc-back" : "cc-back cc-free"}>
      <div ref={card} tabIndex={-1} className="cc-card" role="dialog" aria-modal={modal} aria-labelledby="cc-title">
        <div className="cc-top">
          <span className="logo">Bambi Song</span>
          {custom && readPrefs() === null && (
            <button className="cc-x" onClick={() => setCustom(false)} aria-label="Wróć">
              ←
            </button>
          )}
          {custom && readPrefs() !== null && (
            <button className="cc-x" onClick={() => setOpen(false)} aria-label="Zamknij bez zmian">
              ×
            </button>
          )}
        </div>

        {!custom ? (
          <>
            <h2 id="cc-title" className="cc-h">Dbamy o Twoją prywatność 🍪</h2>
            <p className="cc-p">
              Używamy plików cookies, żeby strona działała wygodnie, żeby wiedzieć, co w niej ulepszyć, i żeby nasze reklamy trafiały
              do właściwych osób. Możesz zgodzić się na wszystkie albo wybrać sam. Zmienisz to w każdej chwili w stopce strony.
            </p>
            <Link href="/polityka-prywatnosci" className="link u cc-link">Polityka prywatności i cookies</Link>
            <div className="cc-btns">
              <button className="btn-outline cc-b" onClick={() => setCustom(true)}>Dopasuj ustawienia</button>
              <button className="btn cc-b" onClick={() => save(all)}>Akceptuję wszystkie</button>
            </div>
          </>
        ) : (
          <>
            <h2 id="cc-title" className="cc-h">Ustawienia cookies</h2>
            <p className="cc-p">
              Wybierz, na które pliki cookies się zgadzasz. „Zapisz ustawienia” zapisze Twój wybór, „Akceptuję wszystkie” włączy wszystkie kategorie.
            </p>
            <Link href="/polityka-prywatnosci" className="link u cc-link">Więcej w polityce prywatności – lista narzędzi</Link>
            <button className="btn cc-b" style={{ marginTop: 4 }} onClick={() => save(all)}>Akceptuję wszystkie</button>
            <div className="cc-cats">
              {CATS.map((c) => {
                const fixed = c.k === "n"
                const on = fixed ? true : prefs[c.k as keyof Prefs]
                const exp = more === c.k
                return (
                  <div key={c.k} className="cc-cat">
                    <div className="cc-row">
                      <button className="cc-name" aria-expanded={exp} onClick={() => setMore(exp ? null : c.k)}>
                        <span className={exp ? "cc-chev up" : "cc-chev"} aria-hidden>⌄</span>
                        {c.name}
                      </button>
                      {fixed ? (
                        <span className="cc-always">Zawsze aktywne</span>
                      ) : (
                        <label className="cc-switch">
                          <input
                            type="checkbox"
                            role="switch"
                            checked={on}
                            aria-label={c.name}
                            onChange={(e) => setPrefs((p) => ({ ...p, [c.k]: e.target.checked }))}
                          />
                          <span aria-hidden />
                        </label>
                      )}
                    </div>
                    {exp && <p className="cc-desc">{c.desc}</p>}
                  </div>
                )
              })}
            </div>
            <div className="cc-foot">
              <button className="btn-outline cc-b" onClick={() => save(prefs)}>Zapisz ustawienia</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export const openCookieSettings = () => document.dispatchEvent(new Event("bs-cookies"))
