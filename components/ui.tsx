"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { CONTACT_EMAIL, PAY_METHODS, XMAS_AFTER, XMAS_END, XMAS_TEXT } from "@/lib/content"
import { openCookieSettings } from "./cookies"

export function PlayIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4v16l13-8z" fill="currentColor" />
    </svg>
  )
}
export function PauseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />
    </svg>
  )
}
export function BackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  )
}
export function Tick({ color = "#2E9E7A" }: { color?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginTop: 3 }} aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/** Odtwarzacz – jeden naraz na stronie. */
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
    const onEnd = () => {
      setPlaying(false)
      setTime(0)
    }
    const onStop = (e: Event) => {
      if ((e as CustomEvent).detail !== a && !a.paused) {
        a.pause()
        setPlaying(false)
      }
    }
    a.addEventListener("timeupdate", onTime)
    a.addEventListener("ended", onEnd)
    document.addEventListener("bs-play", onStop)
    return () => {
      a.pause()
      a.removeEventListener("timeupdate", onTime)
      a.removeEventListener("ended", onEnd)
      document.removeEventListener("bs-play", onStop)
    }
  }, [src])
  const toggle = () => {
    const a = ref.current
    if (!a) return
    document.dispatchEvent(new CustomEvent("bs-play", { detail: a }))
    if (a.paused) {
      void a.play()
      setPlaying(true)
    } else {
      a.pause()
      setPlaying(false)
    }
  }
  const t = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`
  return { playing, toggle, time: t }
}

export function PayRow() {
  return (
    <div className="pay" aria-label="Metody płatności: BLIK, Przelewy24, Visa, Mastercard, Apple Pay, Google Pay">
      {PAY_METHODS.map((m) =>
        m.file ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={m.name} src={`/pay/${m.file}`} alt={m.name} height={22} style={{ height: 22, width: "auto", display: "block" }} loading="lazy" />
        ) : (
          <span key={m.name}>{m.name}</span>
        ),
      )}
    </div>
  )
}

export function Footer({ compact }: { compact?: boolean }) {
  if (compact)
    return (
      <footer className="footer">
        <span>
          Pytania? Napisz: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </span>
      </footer>
    )
  return (
    <footer className="footer">
      <span className="logo" style={{ fontSize: 18, color: "var(--ink)" }}>Bambi Song</span>
      <span style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "4px 16px" }}>
        <Link href="/regulamin">Regulamin</Link>
        <Link href="/polityka-prywatnosci">Polityka prywatności</Link>
        <Link href="/jak-powstaja-piosenki">Jak powstają piosenki</Link>
        <button onClick={openCookieSettings} style={{ border: 0, background: "transparent", padding: 0, color: "var(--ink)", textDecoration: "underline", fontSize: 14, minHeight: 32 }}>Ustawienia cookies</button>
      </span>
      <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    </footer>
  )
}

/** Pasek u góry quizu i zamówienia. Do 22.12 – Święta, potem „Zwykle gotowa w 2 godziny”. */
export function TopBar() {
  const [text, setText] = useState(XMAS_TEXT)
  useEffect(() => {
    if (Date.now() > XMAS_END.getTime()) setText(XMAS_AFTER)
  }, [])
  return <div className="bar">{text}</div>
}

export function useXmas() {
  const [on, setOn] = useState(true)
  useEffect(() => setOn(Date.now() <= XMAS_END.getTime()), [])
  return on
}
