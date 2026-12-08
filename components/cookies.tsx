"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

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

/** Baner cookies: Microsoft Clarity ładuje się dopiero po zgodzie (polityka prywatności pkt 8). */
export function CookieConsent() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let v: string | null = null
    try {
      v = localStorage.getItem(KEY)
    } catch {
      /* ignore */
    }
    if (v === "yes") loadClarity()
    else if (v !== "no") setOpen(true)
    const reopen = () => setOpen(true)
    document.addEventListener("bs-cookies", reopen)
    return () => document.removeEventListener("bs-cookies", reopen)
  }, [])

  const choose = (yes: boolean) => {
    let prev: string | null = null
    try {
      prev = localStorage.getItem(KEY)
      localStorage.setItem(KEY, yes ? "yes" : "no")
    } catch {
      /* ignore */
    }
    setOpen(false)
    if (yes) loadClarity()
    else if (prev === "yes") window.location.reload() // wycofanie zgody – zatrzymanie Clarity
  }

  if (!open) return null
  return (
    <div className="cookie" role="dialog" aria-label="Pliki cookies">
      <div>
        <b>Pliki cookies.</b> Niezbędne zapamiętują Twoje odpowiedzi i zamówienie. Za Twoją zgodą użyjemy też Microsoft Clarity, żeby zobaczyć, jak korzystasz ze strony, i ją ulepszać.{" "}
        <Link href="/polityka-prywatnosci" className="link u" style={{ fontWeight: 700 }}>Więcej</Link>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn-outline" style={{ flex: 1, minHeight: 46, fontSize: 15 }} onClick={() => choose(false)}>Tylko niezbędne</button>
        <button className="btn" style={{ flex: 1, minHeight: 46, fontSize: 15 }} onClick={() => choose(true)}>Akceptuję</button>
      </div>
    </div>
  )
}

export const openCookieSettings = () => document.dispatchEvent(new Event("bs-cookies"))
