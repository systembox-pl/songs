"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { COMPANY } from "@/lib/content"

export function PlayIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5v14l11-7z" fill="currentColor" />
    </svg>
  )
}
export function PauseIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />
    </svg>
  )
}
export function CheckIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--accent-text)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginTop: 3 }} aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/** Odtwarzacz. Bez pliku audio przycisk jest nieaktywny i pokazuje „wkrótce”. */
export function usePlayer(src?: string) {
  const ref = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (!src) return
    const a = new Audio(src)
    a.preload = "none"
    ref.current = a
    const onTime = () => setTime(a.currentTime)
    const onEnd = () => setPlaying(false)
    a.addEventListener("timeupdate", onTime)
    a.addEventListener("ended", onEnd)
    return () => {
      a.pause()
      a.removeEventListener("timeupdate", onTime)
      a.removeEventListener("ended", onEnd)
    }
  }, [src])
  const toggle = () => {
    const a = ref.current
    if (!a) return
    // tylko jeden odtwarzacz naraz
    document.dispatchEvent(new CustomEvent("bs-play", { detail: a }))
    if (a.paused) {
      void a.play()
      setPlaying(true)
    } else {
      a.pause()
      setPlaying(false)
    }
  }
  useEffect(() => {
    const stop = (e: Event) => {
      const a = ref.current
      if (a && (e as CustomEvent).detail !== a && !a.paused) {
        a.pause()
        setPlaying(false)
      }
    }
    document.addEventListener("bs-play", stop)
    return () => document.removeEventListener("bs-play", stop)
  }, [])
  const mmss = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`
  return { available: !!src, playing, toggle, time: mmss }
}

export function MiniPlayer({ title, sub, src, dark }: { title: string; sub: string; src?: string; dark?: boolean }) {
  const p = usePlayer(src)
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
      <button
        className="play"
        onClick={p.toggle}
        disabled={!p.available}
        aria-label={p.available ? `Odtwórz: ${title}` : `${title} – nagranie wkrótce`}
        style={{ width: 52, height: 52, ...(dark ? { background: "var(--ink)", color: "var(--bg)" } : {}) }}
      >
        {p.playing ? <PauseIcon size={20} /> : <PlayIcon />}
      </button>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.3 }}>{title}</div>
        <div style={{ fontSize: 14, color: "var(--muted)" }}>{p.available ? `${sub} · ${p.time}` : `${sub} · nagranie wkrótce`}</div>
      </div>
    </div>
  )
}

export function Footer({ compact }: { compact?: boolean }) {
  return (
    <footer className="footer">
      {!compact && <span className="logo" style={{ fontSize: 20, color: "var(--ink)" }}>Bambi Song</span>}
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontWeight: 800, color: "var(--ink)" }}>{compact ? "Pytania? Napisz lub zadzwoń" : "Kontakt"}</span>
        <span>
          {COMPANY.email} · {COMPANY.phone}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontWeight: 800, color: "var(--ink)" }}>Sprzedawca</span>
        <span>
          {COMPANY.name}, {COMPANY.address}, NIP {COMPANY.nip}
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px" }}>
        <Link href="/regulamin">Regulamin</Link>
        <Link href="/polityka-prywatnosci">Polityka prywatności</Link>
      </div>
    </footer>
  )
}

export function XmasBar() {
  return (
    <div style={{ minHeight: 36, padding: "6px 16px", background: "var(--ink)", color: "var(--bg)", fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textAlign: "center" }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      Zdążysz przed Świętami – zwykle w 2 h
    </div>
  )
}

/** Sezonowy akcent – w grudniu do 24-go (liczony w przeglądarce, po załadowaniu). */
export function useXmas() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const d = new Date()
    setOn(d.getMonth() === 11 && d.getDate() <= 24)
  }, [])
  return on
}
