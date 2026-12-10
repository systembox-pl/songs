"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { ITEM_NAMES, PAKIET_FULL, PRICES, lineItems, total, zl, type Selection } from "@/lib/catalog"
import { HERO_DEMO, IMG } from "@/lib/content"
import { forms, imageSentence, loadAnswers, songTitle, taleTitle, val, type Answers } from "@/lib/quiz"
import { metaIds, newEventId, pixelTrack } from "@/lib/meta-client"
import { gaEvent, netPLN } from "@/lib/ga-client"
import { BackIcon, PauseIcon, PayRow, PlayIcon, TopBar, usePlayer } from "./ui"

export const ORDER_KEY = "bs-order"
export const SECOND_KEY = "bs-second" // sesja Stripe opłaconego zamówienia → druga piosenka 37 zł

export function Order() {
  const router = useRouter()
  const player = usePlayer(HERO_DEMO.audio)
  const [a, setA] = useState<Answers | null>(null)
  const [leadId, setLeadId] = useState("")
  const [second, setSecond] = useState("")
  const [sel, setSel] = useState<Selection>({ pakiet: false, video: false, tale: false, pendrive: false })
  const [more, setMore] = useState(false)
  const [paying, setPaying] = useState(false)
  const [payErr, setPayErr] = useState("")

  useEffect(() => {
    const ans = loadAnswers()
    let id = ""
    let sec = ""
    try {
      id = sessionStorage.getItem("bs-lead") ?? localStorage.getItem("bs-lead") ?? ""
      sec = sessionStorage.getItem(SECOND_KEY) ?? ""
    } catch {
      /* ignore */
    }
    if (!ans.kids[0]?.name || !ans.email || !id) {
      router.replace("/stworz")
      return
    }
    setA(ans)
    setLeadId(id)
    setSecond(sec)
  }, [router])

  if (!a) return <div className="page" />

  const f = forms(a)
  const isSecond = !!second && !sel.pakiet
  const items = lineItems(sel, true, isSecond)
  const sum = total(items)
  const parts = [sel.pakiet ? "Pakiet Prezent" : "Piosenka"]
  if (!sel.pakiet && sel.tale) parts.push("bajka")
  if (!sel.pakiet && sel.video) parts.push("teledysk")
  if (sel.pendrive) parts.push("pendrive + wysyłka")
  const toggle = (k: keyof Selection) => setSel((s) => ({ ...s, [k]: !s[k] }))

  const details = [
    f.fromD ? `od ${f.fromD}` : f.fromM ? `od: ${f.fromM}` : "",
    val(a.occ, a.occOther).toLowerCase(),
    val(a.style, a.styleOther).toLowerCase(),
  ].filter(Boolean)
  const likes = [...a.likes, a.likesOther.trim()].filter(Boolean).join(", ").toLowerCase()
  const ours = [a.toy, a.pet, a.ritual].map((s) => s.trim()).filter(Boolean).join(" · ")

  const addons: { k: "tale" | "video" | "pendrive"; name: string; desc: string; price: number; img: string; inPk: boolean }[] = [
    { k: "tale", name: taleTitle(f), desc: "3–5 minut do słuchania przed snem. Wyślemy ją osobno.", price: PRICES.tale, img: IMG.tale, inPk: true },
    { k: "video", name: "Teledysk z Waszymi zdjęciami", desc: "Do 10 zdjęć – dodasz je po zamówieniu. Film zrobimy, gdy dodasz zdjęcia. Niepubliczny na YouTube – tylko z linkiem.", price: PRICES.video, img: IMG.video, inPk: true },
    { k: "pendrive", name: "Pendrive ze wszystkim, co zamówisz", desc: `Wyślemy, gdy całość będzie gotowa. Adres podasz przy płatności. Wysyłka ${zl(PRICES.shipping)} zł.`, price: PRICES.pendrive, img: IMG.pendrive, inPk: false },
  ]

  const pay = async () => {
    setPaying(true)
    setPayErr("")
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify({ leadId, sel, kids: a.kids, email: a.email, total: sum }))
    } catch {
      /* ignore */
    }
    try {
      const eventId = newEventId("checkout")
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: a, sel, leadId, secondOf: isSecond ? second : undefined, eventId, url: window.location.href, ...metaIds() }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.url) throw new Error(d.error)
      // Meta: wartość netto produktów (bez wysyłki) – tak samo liczy serwer
      const products = items.filter((i) => i.key !== "shipping")
      gaEvent("begin_checkout", { currency: "PLN", value: netPLN(products.reduce((s, i) => s + i.price, 0)), items: products.map((i) => ({ item_id: i.key, item_name: ITEM_NAMES[i.key as keyof typeof ITEM_NAMES] ?? i.key, price: netPLN(i.price), quantity: 1 })) })
      pixelTrack("InitiateCheckout", eventId, { value: Math.round((products.reduce((s, i) => s + i.price, 0) / 1.23) * 100) / 100, currency: "PLN", content_ids: products.map((i) => i.key), content_type: "product", num_items: products.length })
      window.location.href = d.url
    } catch {
      setPayErr("Nie udało się otworzyć płatności. Spróbuj jeszcze raz za chwilę.")
      setPaying(false)
    }
  }

  return (
    <div className="page">
      <TopBar />
      <main style={{ padding: "8px 24px 24px", display: "flex", flexDirection: "column", gap: 18 }}>
        <Link href="/stworz?krok=1" style={{ alignSelf: "flex-start", minHeight: 44, display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800, fontSize: 15 }}>
          <BackIcon />
          Wróć do pytań
        </Link>

        <div style={{ textAlign: "center" }}>
          <h1 className="h1" style={{ fontSize: 32 }}>{songTitle(f)}</h1>
          <p style={{ margin: "8px 0 0", fontSize: 17 }} className="muted">{imageSentence(a, f)}</p>
        </div>

        <section className="card" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="label-up">Tak powstanie piosenka</span>
            <Link href="/stworz?krok=1" className="link u" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", fontSize: 15 }}>zmień</Link>
          </div>
          <div className="head" style={{ fontSize: 30, lineHeight: 1 }}>{f.M}</div>
          <div style={{ fontSize: 16 }}>{details.join(" · ")}</div>
          {likes && <div style={{ fontSize: 16 }} className="muted">lubi: {likes}</div>}
          {ours && <div style={{ fontSize: 16 }} className="muted">Wasze: {ours}</div>}
          {a.message.trim() && (
            <div style={{ marginTop: 8, padding: "12px 14px", borderRadius: 14, background: "var(--cream)", fontSize: 18, fontWeight: 700, fontStyle: "italic" }}>„{a.message.trim()}”</div>
          )}
        </section>

        <button onClick={player.toggle} className="text-btn" style={{ alignSelf: "center", gap: 10 }}>
          <span style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--yellow)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            {player.playing ? <PauseIcon /> : <PlayIcon />}
          </span>
          {player.playing ? `Tak brzmią nasze piosenki · ${player.time} / 0:25` : "Tak brzmią nasze piosenki · 0:25"}
        </button>

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="h2" style={{ fontSize: 22 }}>Możesz dodać</h2>
          <label style={{ display: "flex", gap: 12, alignItems: "center", padding: 14, borderRadius: 20, border: `2px solid ${sel.pakiet ? "var(--sel)" : "var(--yellow)"}`, background: "#fff" }}>
            <input type="checkbox" checked={sel.pakiet} onChange={() => toggle("pakiet")} style={{ width: 24, height: 24, margin: 0, flex: "none", accentColor: "var(--sel)" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <b style={{ fontSize: 18 }}>Pakiet Prezent</b>
                <span style={{ fontSize: 12, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "var(--mint)" }}>Oszczędzasz {PAKIET_FULL - PRICES.pakiet} zł</span>
              </div>
              <div style={{ fontSize: 15 }} className="muted">Piosenka do śpiewania, bajka na dobranoc i film z Waszymi zdjęciami.</div>
              <div style={{ marginTop: 4 }}>
                <b style={{ fontSize: 20 }}>{PRICES.pakiet} zł</b> <span style={{ fontSize: 14 }} className="muted">osobno {PAKIET_FULL} zł</span>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.pakiet} alt="" width={64} height={87} style={{ width: 64, height: "auto", flex: "none" }} />
          </label>

          <button onClick={() => setMore(!more)} aria-expanded={more} className="text-btn u" style={{ alignSelf: "center" }}>
            {more ? "Ukryj inne dodatki" : "Pokaż inne dodatki"}
          </button>
          {more && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {addons.map((x) => {
                const inc = sel.pakiet && x.inPk
                const checked = inc || sel[x.k]
                return (
                  <label key={x.k} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 14px", borderRadius: 18, border: `1.5px solid ${checked ? "var(--sel)" : "var(--tile-line)"}`, background: "#fff", opacity: inc ? 0.7 : 1, cursor: inc ? "default" : "pointer" }}>
                    <input type="checkbox" checked={checked} disabled={inc} onChange={() => !inc && toggle(x.k)} style={{ width: 24, height: 24, margin: 0, flex: "none", accentColor: "var(--sel)" }} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={x.img} alt="" width={48} height={48} style={{ width: 48, height: 48, objectFit: "contain", flex: "none" }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <b style={{ fontSize: 16 }}>{x.name}</b>
                        <b style={{ fontSize: 16, whiteSpace: "nowrap" }}>{inc ? "w pakiecie" : `+${x.price} zł`}</b>
                      </div>
                      <div style={{ fontSize: 14 }} className="muted">{x.desc}</div>
                    </div>
                  </label>
                )
              })}
            </div>
          )}
        </section>

        <p style={{ margin: 0, fontSize: 14, textAlign: "center" }} className="muted">Masz kod rabatowy? Wpiszesz go w następnym kroku.</p>
      </main>

      <div className="sticky">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: 15 }} className="muted">
            {parts.join(" + ")}
            {isSecond && <> · <b style={{ color: "var(--ink)" }}>druga piosenka {PRICES.secondSong} zł zamiast {PRICES.song} zł</b></>}
          </span>
          <b style={{ fontSize: 22, whiteSpace: "nowrap" }}>{zl(sum)} zł</b>
        </div>
        <button className="btn" onClick={pay} disabled={paying}>{paying ? "Otwieram płatność…" : `Zamawiam i płacę ${zl(sum)} zł`}</button>
        {payErr && <div className="err" role="alert">{payErr}</div>}
        <PayRow />
        <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} className="muted">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          Bezpieczna płatność przez
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pay/stripe.png" alt="Stripe" height={16} style={{ height: 16, width: "auto", display: "block" }} />
        </div>
      </div>
    </div>
  )
}

export const itemName = (k: keyof typeof ITEM_NAMES) => ITEM_NAMES[k]
