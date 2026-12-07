"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { ITEM_NAMES, PAKIET_FULL, PRICES, lineItems, total, zl, type Selection } from "@/lib/catalog"
import { TALE_DEMO } from "@/lib/content"
import { genitive, loadAnswers, summaryLines, type Answers } from "@/lib/quiz"
import { Footer, MiniPlayer, XmasBar, useXmas } from "./ui"

const ORDER_KEY = "bs-order"

function Icon({ d }: { d: React.ReactNode }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginTop: 2 }} aria-hidden="true">
      {d}
    </svg>
  )
}

export function Order() {
  const router = useRouter()
  const xmas = useXmas()
  const [a, setA] = useState<Answers | null>(null)
  const [leadId, setLeadId] = useState("")
  const [sel, setSel] = useState<Selection>({ pakiet: false, video: false, tale: false, pendrive: false })
  const [consent, setConsent] = useState(false)
  const [verse, setVerse] = useState<{ state: "off" | "loading" | "ok" | "err"; text: string }>({ state: "off", text: "" })
  const [paying, setPaying] = useState(false)
  const [payErr, setPayErr] = useState("")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    const ans = loadAnswers()
    let id = ""
    try {
      id = sessionStorage.getItem("bs-lead") ?? localStorage.getItem("bs-lead") ?? ""
    } catch {
      /* ignore */
    }
    if (!ans.name || !ans.email || !id) {
      router.replace("/stworz")
      return
    }
    setA(ans)
    setLeadId(id)
    // Pierwsza zwrotka – z pamięci, jeśli odpowiedzi się nie zmieniły
    const sig = JSON.stringify([ans.name, ans.nick, ans.sex, ans.age, ans.from, ans.fromOther, ans.callMe, ans.occ, ans.occOther, ans.mood, ans.moodOther, ans.style, ans.styleOther, ans.likes, ans.likesOther, ans.toy, ans.pet, ans.ritual])
    try {
      const cached = JSON.parse(sessionStorage.getItem("bs-verse") ?? "null")
      if (cached?.sig === sig && cached.text) {
        setVerse({ state: "ok", text: cached.text })
        return
      }
    } catch {
      /* ignore */
    }
    fetch("/api/zwrotka")
      .then((r) => r.json())
      .then((d) => {
        if (!d.enabled) return
        setVerse({ state: "loading", text: "" })
        return fetch("/api/zwrotka", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: ans }) })
          .then((r) => r.json())
          .then((v) => {
            if (v.verse) {
              setVerse({ state: "ok", text: v.verse })
              try {
                sessionStorage.setItem("bs-verse", JSON.stringify({ sig, text: v.verse }))
              } catch {
                /* ignore */
              }
            } else setVerse({ state: "err", text: "" })
          })
      })
      .catch(() => setVerse((v) => (v.state === "loading" ? { state: "err", text: "" } : v)))
  }, [router])

  if (!a) return <div className="page" />

  const kidGen = genitive(a.name, a.sex)
  const hero = `${a.name} ${a.sex === "Chłopiec" ? "jest bohaterem" : "jest bohaterką"}`
  const items = lineItems(sel)
  const sum = total(items)
  const parts = items.filter((i) => i.key !== "shipping").map((i) => (i.key === "pakiet" ? "Pakiet Prezent" : i.key === "song" ? "Piosenka" : ITEM_NAMES[i.key].split(" ")[0].toLowerCase()))
  const summary = parts.join(" + ") + (sel.pendrive ? " + wysyłka" : "")
  const toggle = (k: keyof Selection) => setSel((s) => ({ ...s, [k]: !s[k] }))

  const pay = async () => {
    if (!consent) {
      setTouched(true)
      return
    }
    setPaying(true)
    setPayErr("")
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify({ leadId, sel, kid: a.name, sex: a.sex, email: a.email, total: sum }))
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: a, sel, leadId, consent }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.url) throw new Error(d.error)
      window.location.href = d.url
    } catch {
      setPayErr("Nie udało się otworzyć płatności. Spróbuj jeszcze raz za chwilę.")
      setPaying(false)
    }
  }

  const addons: { k: "tale" | "video" | "pendrive"; name: string; desc: string; price: number }[] = [
    { k: "tale", name: `Bajka, w której ${hero}`, desc: "3–5 minut do słuchania przed snem", price: PRICES.tale },
    { k: "video", name: "Teledysk z Waszymi zdjęciami", desc: "Do 10 zdjęć – dodasz je po zamówieniu. Film na YouTube, widoczny tylko przez link.", price: PRICES.video },
    { k: "pendrive", name: "Pendrive z piosenką", desc: `Fizyczny prezent do wręczenia. Wysyłka ${zl(PRICES.shipping)} zł – adres podasz przy płatności.`, price: PRICES.pendrive },
  ]

  return (
    <div className="page">
      {xmas && <XmasBar />}
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px" }}>
        <Link href="/stworz?krok=1" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 800, fontSize: 15 }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          Pytania
        </Link>
        <span className="logo" style={{ fontSize: 20 }}>Bambi Song</span>
        <span style={{ width: 70 }} />
      </header>

      <main style={{ padding: "8px 20px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
        <h1 className="h1" style={{ fontSize: 30, lineHeight: 1.15 }}>Piosenka dla {kidGen} – zostało tylko zamówić</h1>

        {verse.state !== "off" && verse.state !== "err" && (
          <section className="card" style={{ border: "2px solid var(--accent)", padding: "20px 18px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
            <span className="label-up">Napisane z Twoich odpowiedzi</span>
            <h2 className="h2" style={{ fontSize: 24 }}>Pierwsza zwrotka dla {kidGen}</h2>
            {verse.state === "loading" ? (
              <p className="muted" style={{ margin: 0 }} aria-live="polite">Piszemy pierwszą zwrotkę…</p>
            ) : (
              <p className="verse" style={{ fontSize: 20, lineHeight: 1.5 }}>{verse.text}</p>
            )}
            <p style={{ margin: 0, fontSize: 15 }} className="muted">Tak może zaczynać się Twoja piosenka. Całość z melodią i śpiewem dostaniesz po zamówieniu.</p>
          </section>
        )}

        <section className="card" style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Twoja piosenka</h2>
            <Link href="/stworz?krok=1" className="link" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", fontSize: 15 }}>zmień</Link>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "92px minmax(0, 1fr)", gap: "6px 10px", fontSize: 16 }}>
            {summaryLines(a).map(([k, v]) => (
              <div key={k} style={{ display: "contents" }}>
                <span className="muted">{k}</span>
                <span style={{ fontWeight: 700 }}>{v}</span>
              </div>
            ))}
          </div>
        </section>

        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Co dostajesz za {PRICES.song} zł</h2>
          <div style={{ display: "flex", gap: 12 }}><Icon d={<><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>} /><span>Piosenkę w pliku <b>MP3, ok. 2–3 minuty</b></span></div>
          <div style={{ display: "flex", gap: 12 }}><Icon d={<><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h7" /></>} /><span><b>Tekst piosenki</b></span></div>
          <div style={{ display: "flex", gap: 12 }}><Icon d={<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>} /><span>Link na e-mail <b>{a.email}</b> i SMS-em na <b>{a.phone}</b></span></div>
          <div style={{ display: "flex", gap: 12 }}><Icon d={<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>} /><span>Zwykle w <b>2 godziny</b>, najpóźniej w 24 h</span></div>
        </section>

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Dodaj do prezentu</h2>
          <label style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "18px 16px 16px", borderRadius: "var(--radius)", border: "2.5px solid var(--accent)", background: sel.pakiet ? "var(--sel)" : "var(--surface)", cursor: "pointer" }}>
            <input type="checkbox" checked={sel.pakiet} onChange={() => toggle("pakiet")} style={{ width: 26, height: 26, margin: "2px 0 0", flex: "none", accentColor: "var(--accent)" }} />
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ alignSelf: "flex-start", fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6, padding: "3px 10px", borderRadius: 999, background: "var(--accent)", color: "var(--accent-ink)" }}>Oszczędzasz {PAKIET_FULL - PRICES.pakiet} zł</span>
              <span style={{ fontFamily: "var(--head)", fontWeight: 700, fontSize: 22 }}>Pakiet Prezent</span>
              <span style={{ fontSize: 16 }} className="muted">Piosenka + teledysk + bajka, w której {hero}</span>
              <span style={{ display: "flex", gap: 8, alignItems: "baseline", marginTop: 2 }}>
                <b style={{ fontSize: 22 }}>{PRICES.pakiet} zł</b>
                <s style={{ fontSize: 16 }} className="muted">{PAKIET_FULL} zł</s>
              </span>
            </div>
          </label>
          {addons.map((x) => {
            const included = sel.pakiet && (x.k === "tale" || x.k === "video")
            const checked = included || sel[x.k]
            return (
              <div key={x.k} style={{ borderRadius: "var(--radius)", border: `2px solid ${checked ? "var(--accent)" : "var(--line)"}`, background: checked ? "var(--sel)" : "var(--surface)", opacity: included ? 0.75 : 1 }}>
                <label style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: 16, cursor: included ? "default" : "pointer" }}>
                  <input type="checkbox" checked={checked} disabled={included} onChange={() => toggle(x.k)} style={{ width: 26, height: 26, margin: "2px 0 0", flex: "none", accentColor: "var(--accent)" }} />
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <b style={{ fontSize: 17 }}>{x.name}</b>
                      <b style={{ whiteSpace: "nowrap" }}>{included ? "w pakiecie" : `+${x.price} zł`}</b>
                    </span>
                    <span style={{ fontSize: 15 }} className="muted">{x.desc}</span>
                  </div>
                </label>
                {x.k === "tale" && (
                  <div style={{ margin: "0 16px 14px", padding: 12, borderRadius: 14, background: "var(--surface2)", display: "flex", flexDirection: "column", gap: 8 }}>
                    <MiniPlayer title="Posłuchaj fragmentu bajki" sub="Moment, w którym poznajemy bohaterów" src={TALE_DEMO.audio} />
                    <p className="verse" style={{ fontSize: 16 }}>{TALE_DEMO.text}</p>
                  </div>
                )}
              </div>
            )
          })}
        </section>

        <p style={{ margin: 0, fontSize: 15 }} className="muted">Masz kod rabatowy? Wpiszesz go na stronie płatności.</p>

        <label className="check" style={{ padding: 14, borderRadius: 14, border: `1.5px solid ${consent ? "var(--accent)" : touched ? "#b0281a" : "var(--line)"}`, background: "var(--surface)", fontSize: 15 }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            Proszę o wykonanie piosenki od razu. Wiem, że to treść tworzona na zamówienie i po jej dostarczeniu nie przysługuje mi prawo odstąpienia od umowy. <b style={{ color: "var(--accent-text)" }}>(wymagane)</b>
          </span>
        </label>

        <section style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 15 }} className="muted">
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            Bezpieczna płatność przez Stripe
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></svg>
            BLIK · Przelewy24 · karta · Apple Pay · Google Pay
          </div>
        </section>
      </main>

      <div className="sticky-bar">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: 15, minWidth: 0 }} className="muted">{summary}</span>
          <span style={{ fontWeight: 800, fontSize: 22, whiteSpace: "nowrap" }}>{zl(sum)} zł</span>
        </div>
        <button className="btn" style={{ minHeight: 58, fontSize: 18 }} onClick={pay} disabled={paying}>
          {paying ? "Otwieram płatność…" : `Zamawiam i płacę ${zl(sum)} zł`}
        </button>
        {touched && !consent && <div className="err" style={{ textAlign: "center" }} role="alert">Zaznacz zgodę powyżej, żeby zapłacić</div>}
        {payErr && <div className="err" style={{ textAlign: "center" }} role="alert">{payErr}</div>}
      </div>
      <Footer compact />
    </div>
  )
}
