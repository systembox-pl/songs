"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { PRICES } from "@/lib/catalog"
import { TALE_DEMO } from "@/lib/content"
import { EMPTY, genitive, loadAnswers, saveAnswers } from "@/lib/quiz"
import { Footer, MiniPlayer } from "./ui"

type Saved = { leadId?: string; kid?: string; sex?: string; email?: string; sel?: { pakiet?: boolean; video?: boolean; tale?: boolean } }

export function Thanks() {
  const params = useSearchParams()
  const router = useRouter()
  const [saved, setSaved] = useState<Saved>({})
  const [status, setStatus] = useState<{ state: "loading" | "paid" | "pending" | "test" | "unknown"; order: string; items: string[] }>({ state: "loading", order: "", items: [] })
  const [buying, setBuying] = useState(false)
  const [buyErr, setBuyErr] = useState("")

  useEffect(() => {
    let s: Saved = {}
    try {
      s = JSON.parse(localStorage.getItem("bs-order") ?? "{}")
    } catch {
      /* ignore */
    }
    setSaved(s)
    const sid = params.get("session_id")
    const fromSel = [s.sel?.pakiet ? "pakiet" : "", s.sel?.video ? "video" : "", s.sel?.tale ? "tale" : ""].filter(Boolean)
    if (params.get("test") === "1") {
      setStatus({ state: "test", order: params.get("order") ?? s.leadId ?? "", items: fromSel })
      return
    }
    if (!sid) {
      setStatus({ state: "unknown", order: params.get("order") ?? s.leadId ?? "", items: fromSel })
      return
    }
    fetch(`/api/checkout?session_id=${encodeURIComponent(sid)}`)
      .then((r) => r.json())
      .then((d) => setStatus({ state: d.paid ? "paid" : d.order ? "pending" : "unknown", order: d.order ?? s.leadId ?? "", items: d.items?.length ? d.items : fromSel }))
      .catch(() => setStatus({ state: "unknown", order: s.leadId ?? "", items: fromSel }))
  }, [params])

  const kid = saved.kid ?? ""
  const kidGen = kid ? genitive(kid, saved.sex ?? "") : "Twojego dziecka"
  const hasVideo = status.items.includes("video") || status.items.includes("pakiet")
  const hasTale = status.items.includes("tale") || status.items.includes("pakiet")
  const bought = status.state === "paid" || status.state === "test"

  const timeline = [
    { title: "Przyjęte", text: status.state === "pending" ? "Czekamy na potwierdzenie płatności" : "Płatność zaksięgowana", state: status.state === "pending" ? "now" : "done" },
    { title: "Tworzymy", text: "Piszemy tekst i nagrywamy piosenkę", state: status.state === "pending" ? "next" : "now" },
    { title: "Sprawdzamy", text: "Słuchamy, czy imię brzmi dobrze", state: "next" },
    { title: "Wysyłamy", text: "Link na e-mail i SMS", state: "next" },
  ]

  const buyTale = async () => {
    setBuying(true)
    setBuyErr("")
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: loadAnswers(), sel: { tale: true }, leadId: saved.leadId, extra: true }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.url) throw new Error()
      window.location.href = d.url
    } catch {
      setBuyErr("Nie udało się otworzyć płatności. Spróbuj jeszcze raz.")
      setBuying(false)
    }
  }

  const secondSong = () => {
    const a = loadAnswers()
    saveAnswers({ ...EMPTY, buyer: a.buyer, email: a.email, phone: a.phone, terms: a.terms, remind: a.remind, from: a.from, fromOther: a.fromOther, callMe: a.callMe })
    try {
      sessionStorage.removeItem("bs-verse")
    } catch {
      /* ignore */
    }
    router.push("/stworz?krok=1")
  }

  if (status.state === "loading") return <div className="page" />

  return (
    <div className="page">
      <header style={{ display: "flex", justifyContent: "center", padding: 16 }}>
        <Link href="/" className="logo" style={{ fontSize: 20 }}>Bambi Song</Link>
      </header>
      <main style={{ padding: "8px 20px 32px", display: "flex", flexDirection: "column", gap: 22 }}>
        {status.state === "test" && (
          <div style={{ padding: "10px 14px", borderRadius: 12, background: "#fff3c4", fontWeight: 800, fontSize: 15, textAlign: "center" }}>Tryb testowy – zamówienie bez płatności (brak klucza Stripe)</div>
        )}
        <section style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, textAlign: "center" }}>
          <div style={{ width: 84, height: 84, borderRadius: "50%", background: "var(--t2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>
          </div>
          <h1 className="h1" style={{ fontSize: 30, lineHeight: 1.15 }}>
            {status.state === "unknown" ? "Dziękujemy za zamówienie" : `Dziękujemy! Piosenka dla ${kidGen} już powstaje`}
          </h1>
          {status.order && (
            <p style={{ margin: 0 }} className="muted">
              Nr zamówienia: <b style={{ color: "var(--ink)" }}>{status.order}</b>
            </p>
          )}
          <p style={{ margin: 0 }} className="muted">
            Link wyślemy {saved.email ? <>na <b style={{ color: "var(--ink)" }}>{saved.email}</b></> : "e-mailem"} i SMS-em. Zwykle w 2 godziny, najpóźniej w 24 h.
          </p>
        </section>

        <section className="card" style={{ padding: 18, display: "flex", flexDirection: "column" }}>
          {timeline.map((s, i) => (
            <div key={s.title} style={{ display: "flex", gap: 14 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 32, flex: "none" }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", border: `2.5px solid ${s.state === "next" ? "var(--line)" : "var(--accent)"}`, background: s.state === "done" ? "var(--accent)" : "transparent", color: "var(--accent-ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {s.state === "done" && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                </div>
                {i < timeline.length - 1 && <div style={{ width: 2.5, flex: 1, minHeight: 22, background: s.state === "done" ? "var(--accent)" : "var(--line)" }} />}
              </div>
              <div style={{ padding: "3px 0 16px" }}>
                <div style={{ fontWeight: 800, fontSize: 17 }}>
                  {s.title} <span style={{ fontSize: 14, color: "var(--accent-text)" }}>{s.state === "done" ? "✓" : s.state === "now" ? "· teraz" : ""}</span>
                </div>
                <div style={{ fontSize: 15 }} className="muted">{s.text}</div>
              </div>
            </div>
          ))}
        </section>

        {bought && hasVideo && (
          <section className="card" style={{ border: "2px solid var(--accent)", padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <span className="label-up" style={{ alignSelf: "flex-start" }}>Zamówiony teledysk</span>
            <h2 className="h2" style={{ fontSize: 23 }}>Zdjęcia do teledysku</h2>
            <p style={{ margin: 0, fontSize: 16 }} className="muted">
              Wyślemy Ci e-mailem link do dodania zdjęć (do 10) – {kid || "dziecko"}, Wy razem, ulubione miejsca. Film trafi na YouTube jako niepubliczny – zobaczy go tylko ten, komu wyślesz link.
            </p>
          </section>
        )}

        {bought && !hasTale && (
          <section style={{ background: "var(--surface2)", borderRadius: "var(--radius)", padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 className="h2" style={{ fontSize: 22 }}>Do piosenki dodaj bajkę, w której {kid || "Twoje dziecko"} {saved.sex === "Chłopiec" ? "jest bohaterem" : "jest bohaterką"}</h2>
            <p style={{ margin: 0, fontSize: 16 }} className="muted">3–5 minut do słuchania przed snem. Ze szczegółami, które już są w piosence.</p>
            <div style={{ padding: 12, borderRadius: 14, background: "var(--surface)", display: "flex", flexDirection: "column", gap: 8 }}>
              <MiniPlayer title="Posłuchaj fragmentu bajki" sub="Moment, w którym poznajemy bohaterów" src={TALE_DEMO.audio} />
              <p className="verse" style={{ fontSize: 16 }}>{TALE_DEMO.text}</p>
            </div>
            <button onClick={buyTale} disabled={buying} style={{ minHeight: 48, padding: "0 14px", borderRadius: "var(--btn-radius)", border: 0, background: "var(--ink)", color: "var(--bg)", fontWeight: 800, fontSize: 16 }}>
              {buying ? "Otwieram płatność…" : `Dodaj bajkę za ${PRICES.tale} zł`}
            </button>
            {buyErr && <div className="err" role="alert">{buyErr}</div>}
          </section>
        )}

        <section className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Piosenka dla kolejnego dziecka</h2>
          <p style={{ margin: 0, fontSize: 16 }} className="muted">Dla rodzeństwa, kuzyna albo wnuczka. Dane kontaktowe już mamy.</p>
          <button className="btn-ghost" onClick={secondSong}>Stwórz drugą piosenkę</button>
        </section>
      </main>
      <Footer compact />
    </div>
  )
}
