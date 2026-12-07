"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { DEMOS, FAQ, FILTERS, HERO_DEMO, TALE_DEMO, type Demo } from "@/lib/content"
import { PRICES, zl } from "@/lib/catalog"
import { FROM_TILES, OCC_TILES } from "@/lib/quiz"
import { CheckIcon, Footer, MiniPlayer, PauseIcon, PlayIcon, usePlayer, useXmas } from "./ui"

const TILES = ["var(--t1)", "var(--t2)", "var(--t3)", "var(--t4)", "var(--t5)", "var(--t6)"]
const PRICE_LINE = `${PRICES.song} zł · zwykle gotowa w 2 h · BLIK i karta`

function DemoIcon({ kind }: { kind: Demo["icon"] }) {
  const p = { width: 28, height: 28, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true }
  switch (kind) {
    case "moon":
      return <svg {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
    case "bolt":
      return <svg {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
    case "sun":
      return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    case "tree":
      return <svg {...p}><path d="M12 3 6 11h3l-4 6h14l-4-6h3zM12 17v4" /></svg>
    case "cake":
      return <svg {...p}><path d="M4 21h16v-8H4zM4 16.5c2.5 1.5 5 1.5 8 0s5.5-1.5 8 0M12 13V9M12 6.5a1.3 1.3 0 0 0 0-2.6" /></svg>
    default:
      return <svg {...p}><circle cx="7" cy="17" r="3" /><circle cx="17" cy="16" r="4" /><path d="M4 14V7h6l2 6h3" /></svg>
  }
}

function DemoCard({ d, idx, open, onToggle }: { d: Demo; idx: number; open: boolean; onToggle: () => void }) {
  const p = usePlayer(d.audio)
  return (
    <article className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <div style={{ width: 56, height: 56, flex: "none", borderRadius: 14, background: TILES[idx % TILES.length], display: "flex", alignItems: "center", justifyContent: "center" }}>
          <DemoIcon kind={d.icon} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, lineHeight: 1.3 }}>{d.title}</h3>
          <div style={{ fontSize: 15 }} className="muted">
            {d.from} · {p.available ? (p.playing ? p.time : d.len) : "nagranie wkrótce"}
          </div>
        </div>
        <button className="play outline" onClick={p.toggle} disabled={!p.available} aria-label={p.available ? `Odtwórz: ${d.title}` : `${d.title} – nagranie wkrótce`}>
          {p.playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <span style={{ fontSize: 14, fontWeight: 700 }} className="muted">lubi:</span>
        {d.likes.map((l) => (
          <span key={l} className="pill">{l}</span>
        ))}
      </div>
      <button onClick={onToggle} aria-expanded={open} style={{ minHeight: 44, border: 0, background: "transparent", color: "var(--accent-text)", fontWeight: 800, fontSize: 15, textAlign: "left", padding: 0 }}>
        {open ? "Ukryj szczegóły ↑" : "Co wpisano ↔ co wyszło w piosence →"}
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ border: "1.5px dashed var(--line)", borderRadius: 14, padding: "12px 14px" }}>
            <div className="label-up" style={{ color: "var(--muted)" }}>Co wpisał(a) {d.who}</div>
            <div style={{ fontSize: 16 }}>{d.typed}</div>
          </div>
          <div style={{ textAlign: "center", fontWeight: 800, color: "var(--accent-text)", fontSize: 15 }} aria-hidden="true">↓ w piosence ↓</div>
          <div style={{ background: "var(--surface2)", borderRadius: 14, padding: "12px 14px" }}>
            <div className="label-up" style={{ color: "var(--muted)" }}>Co wyszło w piosence</div>
            <p className="verse" style={{ fontSize: 18 }}>{d.sung}</p>
          </div>
        </div>
      )}
    </article>
  )
}

function HeroPlayer() {
  const p = usePlayer(HERO_DEMO.audio)
  const H = [10, 16, 22, 14, 26, 18, 12, 20, 28, 16, 10, 22, 18, 26, 14, 20, 12, 24, 16, 10, 18, 26, 14, 22, 12, 16, 20, 10, 14, 8]
  return (
    <div className="card" style={{ display: "flex", gap: 14, alignItems: "center" }}>
      <button className="play" style={{ width: 68, height: 68 }} onClick={p.toggle} disabled={!p.available} aria-label={p.available ? `Odtwórz przykład: ${HERO_DEMO.title}` : "Przykład – nagranie wkrótce"}>
        {p.playing ? <PauseIcon size={26} /> : <PlayIcon size={28} />}
      </button>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.3 }}>Posłuchaj: {HERO_DEMO.title}</div>
        <div style={{ fontSize: 14 }} className="muted">
          {HERO_DEMO.from} · refren z imieniem · {p.available ? `${p.time} / ${HERO_DEMO.len}` : "nagranie wkrótce"}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 3, height: 28 }} aria-hidden="true">
          {H.map((h, i) => (
            <span key={i} style={{ width: 4, borderRadius: 2, height: h, background: p.playing && i < 11 ? "var(--accent)" : "var(--bar)" }} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function Home() {
  const router = useRouter()
  const xmas = useXmas()
  const [name, setName] = useState("")
  const [filter, setFilter] = useState("Wszystkie")
  const [openCard, setOpenCard] = useState(0)
  const [openFaq, setOpenFaq] = useState(0)
  const cards = DEMOS.map((d, i) => ({ d, i })).filter(({ d }) => filter === "Wszystkie" || d.tags.includes(filter))

  const startWithName = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    router.push(n ? `/stworz?imie=${encodeURIComponent(n)}` : "/stworz?krok=1")
  }

  return (
    <div className="page">
      <svg width="390" height="520" viewBox="0 0 390 520" style={{ position: "absolute", right: 0, top: 0, pointerEvents: "none" }} aria-hidden="true">
        <defs>
          <filter id="wc" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" />
            <feDisplacementMap in="SourceGraphic" scale="22" />
          </filter>
        </defs>
        <g filter="url(#wc)" opacity="0.55">
          <circle cx="340" cy="70" r="90" fill="#F2C9B8" />
          <circle cx="40" cy="300" r="70" fill="#CFE0C8" />
          <circle cx="360" cy="430" r="60" fill="#F6E0A8" />
        </g>
      </svg>

      <header style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px" }}>
        <span className="logo">Bambi Song</span>
        <Link href="/stworz" style={{ fontWeight: 800, fontSize: 15, color: "var(--accent-text)", padding: "10px 4px", minHeight: 44, display: "inline-flex", alignItems: "center" }}>
          Stwórz piosenkę
        </Link>
      </header>

      <section className="section" style={{ paddingTop: 12, paddingBottom: 36, gap: 18 }}>
        <h1 className="h1">Piosenka, w której Twoje dziecko usłyszy swoje imię</h1>
        <p style={{ margin: 0, fontSize: 18 }} className="muted">
          Kołysanka, piosenka na co dzień albo na prezent – od mamy, taty, dziadków i bliskich. Gotowa nawet w 2 godziny.
        </p>
        <HeroPlayer />
        <form onSubmit={startWithName} className="card" style={{ display: "flex", flexDirection: "column", gap: 10, border: "1.5px solid var(--accent)" }}>
          <label htmlFor="kid-name" style={{ fontWeight: 800, fontSize: 18 }}>
            Jak ma na imię Twoje dziecko?
          </label>
          <input id="kid-name" className="input" type="text" placeholder="np. Zuzia" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} style={{ minHeight: 58, background: "var(--bg)", fontSize: 19, fontWeight: 700 }} />
          <button className="btn" type="submit">Stwórz piosenkę</button>
        </form>
        <p className="price-note">{PRICE_LINE}</p>
      </section>

      <section className="section alt">
        <h2 className="h2">Posłuchaj, jak to brzmi</h2>
        <p style={{ margin: 0 }} className="muted">Każda piosenka powstaje z tego, co wpiszesz o dziecku.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {FILTERS.map((f) => {
            const on = f === filter
            return (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={on} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: `1.5px solid ${on ? "var(--ink)" : "var(--line)"}`, background: on ? "var(--ink)" : "var(--surface)", color: on ? "var(--bg)" : "var(--ink)", fontWeight: 700, fontSize: 15 }}>
                {f}
              </button>
            )
          })}
        </div>
        {cards.map(({ d, i }) => (
          <DemoCard key={d.title} d={d} idx={i} open={openCard === i} onToggle={() => setOpenCard(openCard === i ? -1 : i)} />
        ))}
      </section>

      <section className="section" style={{ gap: 18 }}>
        <h2 className="h2">Jak to działa</h2>
        {[
          ["Opowiedz o dziecku", "Imię, wiek, co lubi. Kilka krótkich pytań."],
          ["Tworzymy piosenkę", "Z imieniem i szczegółami, które wpiszesz."],
          ["Dostajesz link", "E-mailem i SMS-em, zwykle w 2 godziny."],
        ].map(([t, x], i) => (
          <div key={t} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ width: 44, height: 44, flex: "none", borderRadius: "50%", background: TILES[i], display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--head)", fontWeight: 700, fontSize: 20 }}>{i + 1}</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 18 }}>{t}</div>
              <div className="muted">{x}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="section alt" style={{ gap: 14 }}>
        <h2 className="h2">Dla kogo, od kogo, na kiedy</h2>
        <div style={{ fontWeight: 800, fontSize: 15 }} className="muted">Od kogo</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {FROM_TILES.map((x) => (
            <Link key={x.label} href={x.value ? `/stworz?od=${encodeURIComponent(x.value)}` : "/stworz"} className="tile" style={{ minHeight: 64 }}>
              {x.label}
            </Link>
          ))}
        </div>
        <div style={{ fontWeight: 800, fontSize: 15, marginTop: 6 }} className="muted">Okazja</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {OCC_TILES.map((x) => (
            <Link key={x.label} href={`/stworz?okazja=${encodeURIComponent(x.value)}`} className="tile" style={{ minHeight: 64 }}>
              {x.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 36, paddingBottom: 36 }}>
        <h2 className="h2">Co dostajesz</h2>
        <div className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          {["Piosenka MP3, ok. 2–3 minuty, z imieniem dziecka i szczegółami od Ciebie", "Tekst piosenki", "Link do odsłuchu e-mailem i SMS-em – zwykle w 2 h, najpóźniej w 24 h"].map((g) => (
            <div key={g} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <CheckIcon />
              <span>{g}</span>
            </div>
          ))}
          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 800 }}>Piosenka</span>
            <span style={{ fontFamily: "var(--head)", fontWeight: 700, fontSize: 34, color: "var(--accent-text)" }}>{PRICES.song} zł</span>
          </div>
        </div>
        <div style={{ fontWeight: 800, fontSize: 18, marginTop: 4 }}>Możesz też dodać</div>
        {[
          { name: "Teledysk", desc: "Z Waszymi zdjęciami (do 10)", price: PRICES.video, demo: false },
          { name: "Bajka z dzieckiem w roli głównej", desc: "3–5 minut do słuchania", price: PRICES.tale, demo: true },
          { name: "Pendrive z piosenką", desc: `Wysyłka ${zl(PRICES.shipping)} zł`, price: PRICES.pendrive, demo: false },
        ].map((a) => (
          <div key={a.name} style={{ padding: "14px 16px", borderRadius: 16, background: "var(--surface2)", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 800 }}>{a.name}</div>
                <div style={{ fontSize: 15 }} className="muted">{a.desc}</div>
              </div>
              <div style={{ fontWeight: 800, whiteSpace: "nowrap" }}>+{a.price} zł</div>
            </div>
            {a.demo && (
              <div style={{ padding: 12, borderRadius: 14, background: "var(--surface)", display: "flex", flexDirection: "column", gap: 8 }}>
                <MiniPlayer title="Posłuchaj fragmentu bajki" sub="Moment, w którym poznajemy bohaterów" src={TALE_DEMO.audio} />
                <p className="verse" style={{ fontSize: 16 }}>{TALE_DEMO.text}</p>
              </div>
            )}
          </div>
        ))}
        <p style={{ margin: 0, fontSize: 15 }} className="muted">Płacisz raz: BLIK, Przelewy24, karta, Apple Pay, Google Pay.</p>
      </section>

      <section className="section" style={{ gap: 10 }}>
        <h2 className="h2">Kto robi piosenki</h2>
        <p style={{ margin: 0 }} className="muted">[2 zdania od COPY: kto stoi za Bambi Song i jak powstaje każda piosenka.]</p>
      </section>

      <section className="section alt" style={{ gap: 10 }}>
        <h2 className="h2" style={{ marginBottom: 6 }}>Pytania</h2>
        {FAQ.map(([q, a], i) => {
          const open = openFaq === i
          return (
            <div key={q} style={{ background: "var(--surface)", borderRadius: 16, border: "1px solid var(--line)" }}>
              <button onClick={() => setOpenFaq(open ? -1 : i)} aria-expanded={open} style={{ width: "100%", minHeight: 56, padding: "12px 16px", border: 0, background: "transparent", fontWeight: 800, fontSize: 17, textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span>{q}</span>
                <span aria-hidden="true" style={{ fontSize: 22, color: "var(--accent-text)" }}>{open ? "–" : "+"}</span>
              </button>
              {open && <div style={{ padding: "0 16px 16px" }} className="muted">{a}</div>}
            </div>
          )
        })}
      </section>

      <section className="section" style={{ padding: "40px 20px 28px", gap: 14, textAlign: "center" }}>
        {xmas && <div className="label-up" style={{ fontSize: 15 }}>Zdążysz przed Świętami</div>}
        <h2 className="h2" style={{ fontSize: 30, lineHeight: 1.15 }}>Prezent, którego dziecko będzie chciało słuchać jeszcze raz</h2>
        <Link href="/stworz" className="btn">Stwórz piosenkę dla dziecka</Link>
        <p className="price-note">{PRICE_LINE}</p>
      </section>
      <Footer />
    </div>
  )
}
