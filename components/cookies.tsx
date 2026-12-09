"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { captureFbclid, loadPixel } from "@/lib/meta-client"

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

/** Baner cookies: narzędzia analityczne i marketingowe (Clarity, piksel Meta) ładują się dopiero po zgodzie – lista w polityce prywatności pkt 8. */
export function CookieConsent({ pixelId = "" }: { pixelId?: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    captureFbclid() // identyfikator kliknięcia w reklamę – do zdarzeń z serwera (polityka pkt 8a)
    let v: string | null = null
    try {
      v = localStorage.getItem(KEY)
    } catch {
      /* ignore */
    }
    if (v === "yes") {
      loadClarity()
      loadPixel(pixelId)
    }
    else if (v !== "no") setOpen(true)
    const reopen = () => setOpen(true)
    document.addEventListener("bs-cookies", reopen)
    return () => document.removeEventListener("bs-cookies", reopen)
  }, [pixelId])

  const choose = (yes: boolean) => {
    let prev: string | null = null
    try {
      prev = localStorage.getItem(KEY)
      localStorage.setItem(KEY, yes ? "yes" : "no")
    } catch {
      /* ignore */
    }
    setOpen(false)
    if (yes) {
      loadClarity()
      loadPixel(pixelId)
    }
    else if (prev === "yes") window.location.reload() // wycofanie zgody – zatrzymanie Clarity i piksela
  }

  if (!open) return null
  return (
    <div className="cookie" role="dialog" aria-label="Pliki cookies">
      <div>
        Używamy cookies niezbędnych, a za Twoją zgodą także analitycznych i marketingowych.{" "}
        <Link href="/polityka-prywatnosci" className="link u">Więcej</Link>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn-outline" style={{ flex: 1, minHeight: 40, fontSize: 14 }} onClick={() => choose(false)}>Odrzuć</button>
        <button className="btn" style={{ flex: 1, minHeight: 40, fontSize: 14 }} onClick={() => choose(true)}>Akceptuję</button>
      </div>
    </div>
  )
}

export const openCookieSettings = () => document.dispatchEvent(new Event("bs-cookies"))
