"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { ITEM_NAMES, PRICES } from "@/lib/catalog"
import { IMG } from "@/lib/content"
import { EMPTY, forms, loadAnswers, saveAnswers, taleTitle, type Kid } from "@/lib/quiz"
import { ORDER_KEY, SECOND_KEY } from "./order"
import { metaIds, pixelTrack } from "@/lib/meta-client"
import { gaEvent } from "@/lib/ga-client"
import { Footer } from "./ui"

type Saved = { leadId?: string; kids?: Kid[]; email?: string }

export function Thanks() {
  const params = useSearchParams()
  const router = useRouter()
  const [saved, setSaved] = useState<Saved>({})
  const [st, setSt] = useState<{ state: "loading" | "paid" | "pending" | "test" | "unknown"; order: string; items: string[] }>({ state: "loading", order: "", items: [] })
  const [buying, setBuying] = useState(false)
  const [buyErr, setBuyErr] = useState("")
  const [sid, setSid] = useState("")

  useEffect(() => {
    let s: Saved & { items?: string[]; sel?: { pakiet?: boolean; video?: boolean; tale?: boolean; pendrive?: boolean } } = {}
    try {
      s = JSON.parse(localStorage.getItem(ORDER_KEY) ?? "{}")
    } catch {
      /* ignore */
    }
    setSaved(s)
    const fromSel = s.items?.length ? s.items : [s.sel?.pakiet ? "pakiet" : "", s.sel?.video ? "video" : "", s.sel?.tale ? "tale" : "", s.sel?.pendrive ? "pendrive" : ""].filter(Boolean)
    const sid = params.get("session_id")
    setSid(sid ?? "")
    if (params.get("test") === "1") return setSt({ state: "test", order: params.get("order") ?? s.leadId ?? "", items: fromSel })
    if (!sid) return setSt({ state: "unknown", order: params.get("order") ?? s.leadId ?? "", items: fromSel })
    fetch(`/api/checkout?session_id=${encodeURIComponent(sid)}`)
      .then((r) => r.json())
      .then((d) => {
        setSt({ state: d.paid ? "paid" : d.order ? "pending" : "unknown", order: d.order ?? s.leadId ?? "", items: d.items?.length ? d.items : fromSel })
        // Meta: „Zakup” w pikselu (ten sam identyfikator co z serwera; raz na zamówienie)
        if (d.paid) {
          try {
            const k = `bs-px-${sid}`
            if (!localStorage.getItem(k)) {
              localStorage.setItem(k, "1")
              // pakiet = jedna pozycja (udział pakietów w sprzedaży); dokupki – pozycje osobno
              const ids: string[] = d.package ? [d.package] : (d.items ?? []).filter((x: string) => x !== "shipping")
              gaEvent("purchase", { transaction_id: d.order || sid, currency: "PLN", value: d.value, ...(d.package ? { package_id: d.package } : {}), items: ids.map((x) => ({ item_id: x, quantity: 1 })) })
              pixelTrack("Purchase", `purchase_${sid}`, { value: d.value, currency: "PLN", content_ids: ids, content_type: "product" })
            }
          } catch {
            /* ignore */
          }
        }
        // opłacona piosenka → druga piosenka dla rodzeństwa za 37 zł (weryfikacja po stronie serwera)
        if (d.paid && (d.items ?? []).some((k: string) => k === "song" || k === "pakiet")) {
          try {
            localStorage.setItem(SECOND_KEY, sid)
          } catch {
            /* ignore */
          }
        }
      })
      .catch(() => setSt({ state: "unknown", order: s.leadId ?? "", items: fromSel }))
  }, [params])

  const a = { ...EMPTY, kids: saved.kids?.length ? saved.kids : [{ name: "", sex: "", age: "" }] }
  const f = forms(a)
  const hasVideo = st.items.includes("video") || st.items.includes("pakiet")
  const hasTale = st.items.includes("tale") || st.items.includes("pakiet")
  const hasPendrive = st.items.includes("pendrive")
  const hasExtras = st.items.includes("poster")
  const addable = (["version2", "video", "poster", "card", "lyrics"] as const).filter((k) => !st.items.includes(k) && !(k === "video" && hasVideo))
  const bought = st.state === "paid" || st.state === "test"
  const title = st.state === "unknown" ? "Dziękujemy za zamówienie" : f.D ? `Dziękujemy! Piosenka dla ${f.D} już powstaje` : "Dziękujemy! Piosenka już powstaje"

  const steps = [
    { label: "Przyjęte", s: st.state === "pending" ? "now" : "done" },
    { label: "Tworzymy", s: st.state === "pending" ? "next" : "now" },
    { label: "Wysyłamy", s: "next" },
  ]

  const buy = async (k: string) => {
    setBuying(true)
    setBuyErr("")
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: loadAnswers(), add: [k], leadId: saved.leadId, extra: true, url: window.location.href, ...metaIds() }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.url) throw new Error()
      window.location.href = d.url
    } catch {
      setBuyErr("Nie udało się otworzyć płatności. Spróbuj jeszcze raz.")
      setBuying(false)
    }
  }

  const secondSong = () => {
    const prev = loadAnswers()
    saveAnswers({ ...EMPTY, kids: [{ name: "", sex: "", age: "" }], buyer: prev.buyer, email: prev.email, phone: prev.phone, terms: prev.terms, remind: prev.remind, from: prev.from, fromOther: prev.fromOther, callMe: prev.callMe })
    try {
      const sec = localStorage.getItem(SECOND_KEY)
      if (sec) sessionStorage.setItem(SECOND_KEY, sec)
    } catch {
      /* ignore */
    }
    router.push("/stworz?krok=1")
  }

  if (st.state === "loading") return <div className="page" />

  return (
    <div className="page">
      <main style={{ padding: "24px 24px 28px", display: "flex", flexDirection: "column", gap: 20 }}>
        {st.state === "test" && <div style={{ padding: "10px 14px", borderRadius: 12, background: "#fff3c4", fontWeight: 800, fontSize: 15, textAlign: "center" }}>Tryb testowy – zamówienie bez płatności (brak klucza Stripe)</div>}
        <section style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMG.thanks} alt="Dziecko tańczy przy piosence" width={200} height={225} style={{ width: 200, height: "auto", display: "block" }} />
          <h1 className="h1" style={{ marginTop: 6, fontSize: 32 }}>{title}</h1>
          {st.order && <p style={{ margin: 0, fontSize: 15 }} className="muted">Nr zamówienia: <b style={{ color: "var(--ink)" }}>{st.order}</b></p>}
          <p style={{ margin: 0, fontSize: 16 }} className="muted">
            {st.state === "pending" ? "Czekamy na potwierdzenie płatności. " : ""}
            Wyślemy ją {saved.email ? <>na <b style={{ color: "var(--ink)" }}>{saved.email}</b> i SMS-em</> : "e-mailem i SMS-em"}, zwykle w 2 h. Jeśli maila nie widzisz, sprawdź folder Oferty lub Spam.
          </p>
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6, textAlign: "center", fontSize: 14, fontWeight: 800 }}>
          {steps.map((s) => (
            <div key={s.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, color: s.s === "next" ? "var(--muted)" : "var(--ink)" }}>
              <span style={{ width: 32, height: 32, borderRadius: "50%", background: s.s === "done" ? "var(--mint)" : s.s === "now" ? "var(--sel)" : "transparent", border: s.s === "next" ? "2.5px solid #D9CBA9" : 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {s.s === "done" && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1E2140" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                {s.s === "now" && <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--ink)" }} />}
              </span>
              {s.label}
            </div>
          ))}
        </section>

        {bought && (hasVideo || hasTale || hasPendrive || hasExtras) && (
          <p style={{ margin: 0, fontSize: 15, textAlign: "center" }} className="muted">
            {hasExtras ? "Drugą wersję piosenki, plakat, kartę z kodem QR i tekst do druku dostaniesz razem z piosenką. " : ""}
            {hasVideo || hasTale ? `${hasVideo && hasTale ? "Bajkę i teledysk" : hasTale ? "Bajkę" : "Teledysk"} wyślemy osobno, gdy ${hasVideo && hasTale ? "będą gotowe" : "będzie gotowy".replace("gotowy", hasTale ? "gotowa" : "gotowy")} – dostaniesz e-mail i SMS. ` : ""}
            {hasPendrive ? "Pendrive wyślemy, gdy wszystko będzie gotowe. Numer przesyłki dostaniesz e-mailem." : ""}
          </p>
        )}

        {bought && hasVideo && (
          <section className="card" style={{ padding: 18, display: "flex", gap: 14, alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.video} alt="" width={72} height={42} style={{ width: 72, height: "auto", flex: "none" }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 18 }}>Dodaj zdjęcia do teledysku</div>
              <div style={{ fontSize: 15 }} className="muted">Do 10 zdjęć – {f.M || "dziecko"}, Wy razem, ulubione miejsca. Film zrobimy, gdy dodasz zdjęcia.</div>
              <a href={st.state === "test" ? "/zdjecia?test=1" : `/zdjecia?s=${encodeURIComponent(sid)}`} className="btn" style={{ marginTop: 10, minHeight: 48, width: "auto", padding: "0 18px", fontSize: 16, display: "inline-flex", borderRadius: 14 }}>
                Wybierz zdjęcia
              </a>
            </div>
          </section>
        )}

        {bought && !hasTale && (
          <section className="card" style={{ padding: 18, display: "flex", gap: 14, alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.tale} alt="" width={72} height={53} style={{ width: 72, height: "auto", flex: "none" }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 18 }}>Dodaj bajkę na dobranoc</div>
              <div style={{ fontSize: 15 }} className="muted">{f.M ? `${taleTitle(f)}, 3–5 minut.` : "3–5 minut do słuchania przed snem."}</div>
              <button className="btn-outline" style={{ marginTop: 10 }} onClick={() => buy("tale")} disabled={buying}>{buying ? "Otwieram płatność…" : `Dodaj za ${PRICES.tale} zł`}</button>
              {buyErr && <div className="err" role="alert" style={{ textAlign: "left", marginTop: 6 }}>{buyErr}</div>}
            </div>
          </section>
        )}

        {bought && addable.length > 0 && (
          <section className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Dodaj do piosenki</div>
            {addable.map((k) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{ITEM_NAMES[k]}</span>
                <button className="btn-outline" style={{ minHeight: 40, padding: "0 12px", fontSize: 15, whiteSpace: "nowrap" }} onClick={() => buy(k)} disabled={buying}>+{PRICES[k]} zł</button>
              </div>
            ))}
            {buyErr && <div className="err" role="alert" style={{ textAlign: "left" }}>{buyErr}</div>}
          </section>
        )}

        {bought && (
          <button onClick={secondSong} className="text-btn u" style={{ alignSelf: "center" }}>
            Osobna piosenka dla rodzeństwa – {PRICES.secondSong} zł
          </button>
        )}
      </main>
      <Footer compact />
    </div>
  )
}
