"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { DEMOS, FAQ, GETS, HERO_DEMO, IMG, STEPS, type Demo } from "@/lib/content"
import { PRICES } from "@/lib/catalog"
import { genitive } from "@/lib/quiz"
import { Footer, PauseIcon, PayRow, PlayIcon, Tick, usePlayer, useXmas } from "./ui"

const PRICE_LINE = `${PRICES.song} zł · płacisz na końcu · zwykle gotowa w 2 h`
const MENU: [string, string][] = [
  ["#przyklady", "Posłuchaj przykładów"],
  ["#jak-to-dziala", "Jak to działa"],
  ["#co-dostajesz", "Co dostajesz"],
  ["#pytania", "Pytania"],
  ["/stworz?krok=1", "Stwórz piosenkę"],
]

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
  const [menu, setMenu] = useState(false)
  const n = name.trim()
  const nGen = n ? genitive(n, "") : null

  const start = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(n ? `/stworz?imie=${encodeURIComponent(n)}` : "/stworz?krok=1")
  }

  return (
    <div className="page">
      <section style={{ padding: "14px 24px 36px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
        <div style={{ alignSelf: "stretch", display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative" }}>
          <div className="logo">Bambi Song</div>
          <button type="button" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu} style={{ width: 44, height: 44, border: 0, background: "transparent", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {menu ? (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
            )}
          </button>
          {menu && (
            <nav style={{ position: "absolute", right: 0, top: 48, zIndex: 20, minWidth: 220, background: "#fff", borderRadius: 16, boxShadow: "0 8px 28px rgba(30,33,64,0.18)", padding: 8, display: "flex", flexDirection: "column", textAlign: "left" }}>
              {MENU.map(([href, label]) => (
                <a key={href} href={href} onClick={() => setMenu(false)} style={{ padding: "12px 14px", borderRadius: 10, fontWeight: 800, fontSize: 16, color: "var(--ink)", textDecoration: "none" }}>{label}</a>
              ))}
            </nav>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 2 }}>
          <h1 className="h1" style={{ fontSize: 29, lineHeight: 1.12 }}>
            Podaruj dziecku<br />piosenkę z&nbsp;jego imieniem&nbsp;
            <svg width="28" height="26" viewBox="0 0 24 22" aria-hidden="true" style={{ display: "inline-block", verticalAlign: "-3px" }}><path fill="#EF4444" d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4z" /></svg>
          </h1>
          <p style={{ margin: "2px 0 0", fontSize: 15.5, lineHeight: 1.45, textWrap: "pretty" }}>
            Dziecko usłyszy w piosence swoje imię, imię ulubionego pluszaka, swoje małe radości, pasje i marzenia. Wszystko to, co sprawia, że jest wyjątkowe.
          </p>
          <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.45, textWrap: "pretty" }}>
            Wyobraź sobie ten uśmiech, gdy zrozumie, że to piosenka właśnie o nim. Piosenka, która należy tylko do niego.
          </p>
        </div>
        <div style={{ position: "relative", width: 230, marginTop: 4 }}>
          <div aria-hidden="true" style={{ position: "absolute", left: "50%", top: "52%", width: 190, height: 190, transform: "translate(-50%, -50%)", borderRadius: "50%", background: "radial-gradient(circle, rgba(255,201,60,0.22) 0%, rgba(255,201,60,0.10) 55%, rgba(255,201,60,0) 72%)" }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMG.hero} alt="Dziecko w słuchawkach słucha piosenki" width={230} height={211} style={{ position: "relative", width: 230, height: "auto", display: "block" }} fetchPriority="high" />
          <button onClick={hero.toggle} style={{ position: "absolute", left: "50%", bottom: -8, transform: "translateX(-50%)", whiteSpace: "nowrap", minHeight: 48, padding: "0 18px 0 7px", border: 0, borderRadius: 999, background: "#fff", boxShadow: "0 4px 16px rgba(30,33,64,0.14)", color: "var(--ink)", fontWeight: 800, fontSize: 16, display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--yellow)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              {hero.playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
            </span>
            {hero.playing ? `${HERO_DEMO.title} · ${hero.time} / 0:25` : "Posłuchaj przykładu · 0:25"}
          </button>
        </div>
        <div style={{ marginTop: 18, display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
          <span className="head" style={{ fontSize: 40, lineHeight: 1, color: "var(--btn)" }}>{PRICES.song} zł</span>
          <span aria-hidden="true" style={{ width: 1.5, height: 40, background: "var(--line)" }} />
          <span style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left" }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--btn)" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            <span style={{ fontSize: 15, lineHeight: 1.25 }}><b>Gotowa</b><br />zwykle w <b>2 h</b></span>
          </span>
        </div>
        <form onSubmit={start} style={{ marginTop: 8, width: "100%", display: "flex", flexDirection: "column", gap: 10, textAlign: "left" }}>
          <label htmlFor="kid" className="head" style={{ fontSize: 22, textAlign: "center" }}>Jak ma na imię dziecko?</label>
          <input id="kid" className="input" type="text" placeholder="np. Zosia" autoComplete="off" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} style={{ minHeight: 58, borderRadius: 16, fontSize: 19, fontWeight: 700 }} />
          <button type="submit" className="btn" style={{ borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
            {nGen ? `Stwórz piosenkę dla ${nGen}` : "Stwórz wyjątkową piosenkę"}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
        <p className="muted" style={{ margin: 0, fontSize: 15, display: "inline-flex", alignItems: "center", gap: 8 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          Na tym etapie nic nie płacisz
        </p>
        <Link href="/stworz?krok=1&rodzenstwo=1" style={{ marginTop: 4, width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", borderRadius: 999, background: "var(--cream)", textDecoration: "none", textAlign: "left" }}>
          <svg width="36" height="30" viewBox="0 0 36 30" aria-hidden="true" style={{ flex: "none" }}><g fill="#C2621B"><circle cx="11" cy="8" r="5.5" /><path d="M1 28c0-6 4.5-10 10-10s10 4 10 10z" /><circle cx="25" cy="9" r="5" /><path d="M15.5 28c.4-5.6 4.4-9 9.5-9 5.3 0 9 3.6 9 9z" /></g></svg>
          <span aria-hidden="true" style={{ width: 1.5, height: 34, background: "#EBCB9A" }} />
          <span style={{ lineHeight: 1.3 }}>
            <span className="head" style={{ display: "block", fontSize: 18, color: "#B4501B" }}>Piosenka dla rodzeństwa?</span>
            <span style={{ fontSize: 15, color: "#B4501B" }}>Jedna wspólna, w tej samej cenie.</span>
          </span>
        </Link>
        <a href="#jak-to-dziala" className="head" style={{ marginTop: 2, minHeight: 44, display: "inline-flex", alignItems: "center", gap: 8, fontSize: 19, color: "var(--ink)", textDecoration: "none" }}>
          Jak to działa?
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </a>
      </section>

      <section style={{ padding: "32px 24px", background: "#fff", display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="h2" id="przyklady" style={{ scrollMarginTop: 16 }}>Posłuchaj przykładów</h2>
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
        <h2 className="h2" id="jak-to-dziala" style={{ scrollMarginTop: 16 }}>Jak to działa</h2>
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
            <h2 className="h2" id="co-dostajesz" style={{ fontSize: 22, scrollMarginTop: 16 }}>Co dostajesz</h2>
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
        <h2 className="h2" id="pytania" style={{ marginBottom: 6, scrollMarginTop: 16 }}>Pytania</h2>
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
