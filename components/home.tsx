"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { DEMOS, FAQ, GETS, HERO_DEMO, IMG, STEPS, type Demo } from "@/lib/content"
import { PRICES } from "@/lib/catalog"
import { genitive } from "@/lib/quiz"
import { Footer, PauseIcon, PayRow, PlayIcon, Tick, usePlayer, useXmas } from "./ui"

const PRICE_LINE = `${PRICES.song} zł · płacisz na końcu · zwykle gotowa w 2 h`

function DemoCard({ d, open, onToggle }: { d: Demo; open: boolean; onToggle: () => void }) {
  const p = usePlayer(d.audio)
  return (
    <div style={{ padding: 12, borderRadius: 18, background: "var(--bg)", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button onClick={p.toggle} aria-label={`${p.playing ? "Zatrzymaj" : "Odtwórz"}: ${d.title}`} style={{ width: 52, height: 52, flex: "none", borderRadius: "50%", border: 0, background: d.bg, color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {p.playing ? <PauseIcon size={20} /> : <PlayIcon size={22} />}
        </button>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{d.title}</div>
          <div style={{ fontSize: 15 }} className="muted">{p.playing ? `${p.time} / 0:25` : d.sub}</div>
        </div>
      </div>
      <button onClick={onToggle} aria-expanded={open} className="text-btn link" style={{ alignSelf: "flex-start", minHeight: 40, fontSize: 15 }}>
        {open ? "Zwiń ↑" : "Zobacz, jak powstała →"}
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ padding: "12px 14px", borderRadius: 14, border: "1.5px dashed #E2D6BC", background: "#fff" }}>
            <div className="label-up" style={{ fontSize: 12 }}>{d.who}</div>
            <div style={{ fontSize: 15 }}>{d.typed}</div>
            <div style={{ marginTop: 6, fontSize: 15, fontWeight: 800 }}>„{d.message}”</div>
          </div>
          <div style={{ textAlign: "center", fontSize: 14, fontWeight: 800, color: "var(--link)" }} aria-hidden="true">↓ i tak to brzmi ↓</div>
          <div style={{ padding: "12px 14px", borderRadius: 14, background: "var(--cream)" }}>
            <div className="label-up" style={{ fontSize: 12 }}>Fragment piosenki</div>
            <div className="lyric">{d.lyric}</div>
          </div>
        </div>
      )}
    </div>
  )
}

export function Home() {
  const router = useRouter()
  const xmas = useXmas()
  const hero = usePlayer(HERO_DEMO.audio)
  const [name, setName] = useState("")
  const [how, setHow] = useState(-1)
  const [faq, setFaq] = useState(-1)
  const n = name.trim()
  const nGen = n ? genitive(n, "") : null

  const start = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(n ? `/stworz?imie=${encodeURIComponent(n)}` : "/stworz?krok=1")
  }

  return (
    <div className="page">
      <section style={{ padding: "16px 24px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
        <div className="logo" style={{ alignSelf: "flex-start" }}>Bambi Song</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
          <h1 className="h1" style={{ fontSize: 30, lineHeight: 1.12, textWrap: "balance" }}>Podaruj dziecku niezapomniane wspomnienia, do których będzie ciągle powracać</h1>
          <p style={{ margin: 0, fontFamily: "var(--head)", fontWeight: 700, fontSize: 20, lineHeight: 1.2 }}>Piosenka z imieniem dziecka i Twoją miłością w każdym słowie</p>
        </div>
        <div style={{ position: "relative", width: 250 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMG.hero} alt="Dziecko w słuchawkach słucha piosenki" width={250} height={229} style={{ width: 250, height: "auto", display: "block" }} fetchPriority="high" />
          <button onClick={hero.toggle} style={{ position: "absolute", left: "50%", bottom: -6, transform: "translateX(-50%)", whiteSpace: "nowrap", minHeight: 44, padding: "0 16px 0 6px", border: 0, borderRadius: 999, background: "#fff", boxShadow: "0 4px 14px rgba(30,33,64,0.14)", color: "var(--ink)", fontWeight: 800, fontSize: 15, display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--yellow)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              {hero.playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            </span>
            {hero.playing ? `${HERO_DEMO.title} · ${hero.time} / 0:25` : "Posłuchaj przykładu · 0:25"}
          </button>
        </div>
        <form onSubmit={start} style={{ marginTop: 14, width: "100%", display: "flex", flexDirection: "column", gap: 10, textAlign: "left" }}>
          <label htmlFor="kid" style={{ fontWeight: 800, fontSize: 19, textAlign: "center" }}>Jak ma na imię dziecko?</label>
          <input id="kid" className="input" type="text" placeholder="np. Zosia" autoComplete="off" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} style={{ minHeight: 58, borderRadius: 16, fontSize: 19, fontWeight: 700 }} />
          <button type="submit" className="btn">{nGen ? `Stwórz piosenkę dla ${nGen}` : "Stwórz piosenkę"}</button>
        </form>
        <p className="note">{PRICE_LINE}</p>
        <Link href="/stworz?krok=1&rodzenstwo=1" className="link" style={{ fontSize: 15, minHeight: 44, display: "inline-flex", alignItems: "center" }}>
          Piosenka dla rodzeństwa? Jedna wspólna, w tej samej cenie →
        </Link>
      </section>

      <section style={{ padding: "32px 24px", background: "#fff", display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="h2">Posłuchaj przykładów</h2>
        {DEMOS.map((d, i) => (
          <DemoCard key={d.title} d={d} open={how === i} onToggle={() => setHow(how === i ? -1 : i)} />
        ))}
      </section>

      <section style={{ padding: "28px 24px", display: "flex", alignItems: "center", gap: 16 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG.siblings} alt="Rodzeństwo słucha piosenki w jednych słuchawkach" width={120} height={128} style={{ width: 120, height: "auto", flex: "none" }} loading="lazy" />
        <div>
          <div className="head" style={{ fontSize: 21, lineHeight: 1.15 }}>Rodzeństwo w jednej piosence</div>
          <div style={{ fontSize: 16 }} className="muted">Do trojga dzieci. Ta sama cena – {PRICES.song} zł.</div>
        </div>
      </section>

      <section style={{ padding: "8px 24px 32px", display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="h2">Jak to działa</h2>
        {STEPS.map((s) => (
          <div key={s.n} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div className="head" style={{ width: 40, height: 40, flex: "none", borderRadius: "50%", background: s.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19 }}>{s.n}</div>
            <div>
              <div style={{ fontWeight: 800 }}>{s.title}</div>
              <div style={{ fontSize: 16 }} className="muted">{s.text}</div>
            </div>
          </div>
        ))}
      </section>

      <section style={{ padding: "0 24px 32px" }}>
        <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h2 className="h2" style={{ fontSize: 22 }}>Co dostajesz</h2>
            <span className="head" style={{ fontSize: 30, color: "var(--link)" }}>{PRICES.song} zł</span>
          </div>
          {GETS.map((g) => (
            <div key={g} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 16 }}>
              <Tick />
              <span>{g}</span>
            </div>
          ))}
          <div style={{ borderTop: "1px solid var(--soft-line)", paddingTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.tale} alt="" width={44} height={33} style={{ width: 44, height: "auto" }} loading="lazy" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.video} alt="" width={44} height={26} style={{ width: 44, height: "auto" }} loading="lazy" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.pendrive} alt="" width={26} height={36} style={{ width: 26, height: "auto" }} loading="lazy" />
            <span style={{ fontSize: 15 }} className="muted">Możesz też dodać bajkę, teledysk i pendrive.</span>
          </div>
          <PayRow />
        </div>
      </section>

      <section style={{ padding: "0 24px 32px", display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 className="h2" style={{ marginBottom: 6 }}>Pytania</h2>
        {FAQ.map(([q, a], i) => {
          const open = faq === i
          return (
            <div key={q} style={{ background: "#fff", borderRadius: 16 }}>
              <button onClick={() => setFaq(open ? -1 : i)} aria-expanded={open} style={{ width: "100%", minHeight: 56, padding: "12px 16px", border: 0, background: "transparent", fontWeight: 800, fontSize: 16, textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span>{q}</span>
                <span aria-hidden="true" style={{ fontSize: 22, color: "var(--link)" }}>{open ? "–" : "+"}</span>
              </button>
              {open && <div style={{ padding: "0 16px 16px", fontSize: 16 }} className="muted">{a}</div>}
            </div>
          )
        })}
      </section>

      <section style={{ padding: "16px 24px 36px", display: "flex", flexDirection: "column", gap: 14, textAlign: "center" }}>
        {xmas && <div className="label-up" style={{ color: "var(--link)", fontSize: 14 }}>Zdążysz przed Świętami – zamów do 22.12</div>}
        <h2 className="h2" style={{ fontSize: 28, lineHeight: 1.12 }}>Prezent, przy którym dziecko woła: „Jeszcze raz!”</h2>
        <Link href="/stworz" className="btn">Stwórz piosenkę dla dziecka</Link>
        <p className="note">{PRICE_LINE}</p>
      </section>
      <div style={{ padding: "0 24px 22px" }}>
        <PayRow />
      </div>
      <Footer />
    </div>
  )
}
