"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { ITEM_NAMES, PACKAGES, getPackage, packageSaving, packageValue, zl, type ItemKey, type PackageId } from "@/lib/catalog"

/* Kafelki pakietów (radio) + okienka ⓘ. Jedno okienko naraz; ⓘ nie zmienia wyboru pakietu. */

export const OLD_PRICE = "#BC5555"
export const NEW_PRICE = "#34774E"

export type InfoId = "video" | "poster" | "card" | "lyrics" | "tale"
export type Info = { title: string; text: ReactNode; img: string; alt: string; ratio?: string }

const LINE: Partial<Record<ItemKey, string>> = {
  song: "Spersonalizowana piosenka MP3",
  version2: "Druga wersja muzyczna piosenki",
  video: "Teledysk ze zdjęciami na YouTube",
  poster: "Personalizowany plakat w stylu odtwarzacza",
  card: "Karta prezentowa z kodem QR",
  lyrics: "Tekst piosenki do wydrukowania",
  tale: "Personalizowana bajka audio",
}

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={NEW_PRICE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", marginTop: 3 }}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export function Price({ id, price, size = 19 }: { id: PackageId; price: number; size?: number }) {
  const p = getPackage(id)
  const value = packageValue(p)
  const showOld = id !== "basic" && value > price
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6, whiteSpace: "nowrap", flex: "none" }}>
      {showOld && <s style={{ color: OLD_PRICE, fontSize: size - 5, fontWeight: 700 }}>{zl(value)}&nbsp;zł</s>}
      <b style={{ color: NEW_PRICE, fontSize: size, fontWeight: 800 }}>{zl(price)}&nbsp;zł</b>
    </span>
  )
}

export function PackagePicker({
  value,
  onChange,
  infos,
  taleLine,
  basicPrice,
  basicNote,
  onInfo,
}: {
  value: PackageId
  onChange: (id: PackageId) => void
  infos: Record<InfoId, Info>
  taleLine: string
  basicPrice: number
  basicNote?: string
  onInfo?: (id: InfoId) => void
}) {
  const [open, setOpen] = useState<{ id: InfoId; el: HTMLButtonElement } | null>(null)

  const toggleInfo = (id: InfoId, el: HTMLButtonElement) => {
    setOpen((o) => {
      if (o?.id === id) return null
      onInfo?.(id)
      return { id, el }
    })
  }

  return (
    <div role="radiogroup" aria-label="Wybierz pakiet" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {PACKAGES.map((p) => {
        const sel = value === p.id
        const featured = p.id === "gift"
        const price = p.id === "basic" ? basicPrice : p.price
        const saving = p.id === "basic" ? 0 : packageSaving(p)
        return (
          <div key={p.id} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
            {p.badge && (
              <span style={{ marginLeft: 14, padding: "3px 10px", borderRadius: "8px 8px 0 0", background: "var(--yellow)", fontSize: 11.5, fontWeight: 800, letterSpacing: 0.5 }}>{p.badge}</span>
            )}
            <label
              style={{
                width: "100%",
                display: "flex",
                gap: 12,
                padding: "12px 14px",
                borderRadius: p.badge ? "0 16px 16px 16px" : 16,
                border: sel ? "2px solid var(--sel)" : featured ? "2px solid var(--yellow)" : "1.5px solid var(--tile-line)",
                margin: sel || featured ? 0 : "0.5px",
                background: featured ? "#fffaf0" : "#fff",
                cursor: "pointer",
                transition: "border-color .15s",
              }}
            >
              <input type="radio" name="pakiet" value={p.id} checked={sel} onChange={() => onChange(p.id)} className="sr-only" />
              <span aria-hidden="true" className="radio-dot" data-on={sel ? "1" : "0"} />
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <span style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 17, lineHeight: 1.25, display: "block" }}>{p.name}</b>
                    {saving > 0 && <span style={{ fontSize: 13, fontWeight: 800, color: NEW_PRICE, whiteSpace: "nowrap", display: "block" }}>Oszczędzasz {zl(saving)}&nbsp;zł</span>}
                    {p.subtitle && !saving && <span style={{ fontSize: 13.5 }} className="muted">{p.subtitle}</span>}
                    {p.id === "basic" && basicNote && <span style={{ fontSize: 13, fontWeight: 800, display: "block" }}>{basicNote}</span>}
                  </span>
                  <Price id={p.id} price={price} />
                </span>
                {p.includes && <span style={{ fontSize: 14, fontWeight: 800 }}>Wszystko z pakietu {getPackage(p.includes).name} +</span>}
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  {p.shows.map((k) => {
                    const info = (k in infos ? k : null) as InfoId | null
                    return (
                      <li key={k} style={{ display: "flex", gap: 7, alignItems: "flex-start", fontSize: 14.5, lineHeight: 1.35 }}>
                        <Check />
                        <span style={{ minWidth: 0 }}>
                          <NoOrphan text={LINE[k] ?? ITEM_NAMES[k]}>
                            {info && <InfoButton id={info} label={infos[info].title} open={open?.id === info} onToggle={toggleInfo} />}
                          </NoOrphan>
                          {k === "tale" && <span style={{ display: "block", fontSize: 13 }} className="muted">{taleLine}</span>}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </span>
            </label>
          </div>
        )
      })}
      {open && <Popover info={infos[open.id]} anchor={open.el} onClose={() => setOpen(null)} />}
    </div>
  )
}

export function InfoButton({ id, label, open, onToggle }: { id: InfoId; label: string; open: boolean; onToggle: (id: InfoId, el: HTMLButtonElement) => void }) {
  return (
    <button
      type="button"
      className="info-btn"
      data-info-opener={id}
      aria-label={`Więcej o: ${label}`}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={(e) => {
        // przycisk w etykiecie: bez zaznaczania pakietu
        e.preventDefault()
        e.stopPropagation()
        onToggle(id, e.currentTarget)
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 11v6" strokeLinecap="round" />
        <circle cx="12" cy="7.6" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    </button>
  )
}

export function Popover({ info, anchor, onClose }: { info: Info; anchor: HTMLButtonElement; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; w: number } | null>(null)

  const place = useCallback(() => {
    const r = anchor.getBoundingClientRect()
    const vw = document.documentElement.clientWidth
    const vh = window.innerHeight
    const w = Math.min(290, vw - 24)
    const h = ref.current?.offsetHeight ?? 330
    let left = r.left + r.width / 2 - w / 2
    left = Math.max(12, Math.min(left, vw - w - 12))
    // pod ikonką; gdy brak miejsca – nad nią; gdy nigdzie – pod ikonką i przewijamy stronę, żeby okienko było widać całe
    let top = r.bottom + 8
    let scroll = 0
    if (top + h > vh - 12) {
      if (r.top - h - 8 >= 12) top = r.top - h - 8
      else scroll = Math.min(top + h - (vh - 12), r.top - 12)
    }
    setPos({ top: top + window.scrollY, left: left + window.scrollX, w })
    return scroll
  }, [anchor])

  useLayoutEffect(() => {
    const scroll = place()
    if (scroll > 0) requestAnimationFrame(() => window.scrollBy({ top: scroll, behavior: "smooth" }))
  }, [place])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onClose()
        anchor.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (ref.current?.contains(t) || anchor.contains(t)) return
      onClose()
    }
    window.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onDown)
    const onResize = () => void place()
    window.addEventListener("resize", onResize)
    ref.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onDown)
      window.removeEventListener("resize", onResize)
    }
  }, [anchor, onClose, place])

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={info.title}
      tabIndex={-1}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        top: pos?.top ?? -9999,
        left: pos?.left ?? 0,
        width: pos?.w ?? 290,
        zIndex: 50,
        background: "#fff",
        borderRadius: 18,
        boxShadow: "0 12px 34px rgba(30,33,64,.22), 0 1px 3px rgba(30,33,64,.08)",
        overflow: "hidden",
        outline: "none",
        color: "var(--ink)",
      }}
    >
      <div style={{ position: "relative", width: "100%", aspectRatio: info.ratio ?? "4 / 3", maxHeight: "42vh", background: "var(--bg)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={info.img} alt={info.alt} width={290} height={290} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      </div>
      <button
        type="button"
        onClick={() => {
          onClose()
          anchor.focus()
        }}
        aria-label="Zamknij"
        style={{ position: "absolute", top: 8, right: 8, width: 32, height: 32, border: 0, borderRadius: "50%", background: "rgba(255,255,255,.9)", boxShadow: "0 1px 4px rgba(0,0,0,.15)", fontSize: 22, lineHeight: 1, color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}
      >
        ×
      </button>
      <div style={{ padding: "12px 16px 16px" }}>
        <div style={{ fontWeight: 800, fontSize: 19, lineHeight: 1.2, marginBottom: 6 }}>{info.title}</div>
        <div style={{ fontSize: 15.5, lineHeight: 1.45 }}>{info.text}</div>
      </div>
    </div>,
    document.body,
  )
}


/** Ostatnie słowo razem z ikonką ⓘ – ikonka nie zostaje sama w nowej linii. */
export function NoOrphan({ text, children }: { text: string; children?: ReactNode }) {
  if (!children) return <>{text}</>
  const i = text.lastIndexOf(" ")
  return (
    <>
      {i > 0 ? text.slice(0, i + 1) : ""}
      <span style={{ whiteSpace: "nowrap" }}>
        {i > 0 ? text.slice(i + 1) : text}
        {children}
      </span>
    </>
  )
}
