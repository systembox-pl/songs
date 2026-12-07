"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { HERO_DEMO } from "@/lib/content"
import { PRICES } from "@/lib/catalog"
import { EMPTY, OPTIONS, emailOk, genitive, loadAnswers, phoneOk, saveAnswers, type Answers } from "@/lib/quiz"
import { MiniPlayer } from "./ui"

type Single = "sex" | "age" | "from" | "occ" | "mood" | "style" | "voice"
type OtherKey = "fromOther" | "occOther" | "moodOther" | "styleOther" | "likesOther"

const LAST = 9

function Tiles({ items, value, onPick, cols, center, h = 56 }: { items: string[]; value: string | string[]; onPick: (v: string) => void; cols?: number; center?: boolean; h?: number }) {
  const sel = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v)
  return (
    <div style={cols ? { display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 10 } : { display: "flex", flexWrap: "wrap", gap: 8 }}>
      {items.map((v) => (
        <button key={v} type="button" className={`tile${center ? " center" : ""}`} aria-pressed={sel(v)} onClick={() => onPick(v)} style={{ minHeight: h, padding: cols ? undefined : "8px 14px" }}>
          {v}
        </button>
      ))}
    </div>
  )
}

function Other({ open, onToggle, value, onChange, ph, h = 56, center }: { open: boolean; onToggle: () => void; value: string; onChange: (v: string) => void; ph: string; h?: number; center?: boolean }) {
  return (
    <>
      <button type="button" className={`tile other${center ? " center" : ""}`} aria-expanded={open} onClick={onToggle} style={{ minHeight: h, borderColor: open ? "var(--accent)" : undefined }}>
        Inne – wpisz
      </button>
      {open && (
        <label className="field" style={{ fontSize: 15 }}>
          Wpisz po swojemu
          <input className="input" type="text" placeholder={ph} value={value} onChange={(e) => onChange(e.target.value)} maxLength={120} autoFocus style={{ borderColor: "var(--accent)" }} />
        </label>
      )}
    </>
  )
}

export function Quiz() {
  const router = useRouter()
  const params = useSearchParams()
  const [a, setA] = useState<Answers>(EMPTY)
  const [step, setStep] = useState(0)
  const [ready, setReady] = useState(false)
  const [otherOpen, setOtherOpen] = useState<Record<string, boolean>>({})
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendErr, setSendErr] = useState("")
  const [verse, setVerse] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  // Start: odpowiedzi z pamięci przeglądarki + parametry ze strony głównej (?imie=, ?od=, ?okazja=, ?krok=)
  useEffect(() => {
    const saved = loadAnswers()
    const imie = params.get("imie")?.trim()
    const od = params.get("od")
    const okazja = params.get("okazja")
    const next = { ...saved }
    if (imie) next.name = imie.slice(0, 40)
    if (od && OPTIONS.from.includes(od)) next.from = od
    if (okazja && OPTIONS.occ.includes(okazja)) next.occ = okazja
    setA(next)
    const krok = Number(params.get("krok"))
    if (imie) setStep(2)
    else if (krok >= 1 && krok <= LAST) setStep(krok)
    setOtherOpen({ from: !!next.fromOther, occ: !!next.occOther, mood: !!next.moodOther, style: !!next.styleOther, likes: !!next.likesOther })
    setReady(true)
    fetch("/api/zwrotka")
      .then((r) => r.json())
      .then((d) => setVerse(!!d.enabled))
      .catch(() => setVerse(false))
  }, [params])

  useEffect(() => {
    if (ready) saveAnswers(a)
  }, [a, ready])

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0 })
    setTouched(false)
  }, [step])

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }))
  const pick = (k: Single, v: string) => setA((p) => ({ ...p, [k]: v }))
  const toggleLike = (v: string) => setA((p) => ({ ...p, likes: p.likes.includes(v) ? p.likes.filter((x) => x !== v) : [...p.likes, v] }))
  const toggleOther = (group: string, key: OtherKey) => {
    setOtherOpen((o) => {
      if (o[group]) setA((p) => ({ ...p, [key]: "" }))
      return { ...o, [group]: !o[group] }
    })
  }

  const kid = a.name.trim() || "Twoje dziecko"
  const kidGen = a.name.trim() ? genitive(a.name, a.sex) : "dziecka"
  const has = (main: string, other: string) => !!(main || other.trim())

  const problem = (): string => {
    switch (step) {
      case 1:
        return a.name.trim() ? "" : "Wpisz imię dziecka."
      case 2:
        return !a.sex ? "Zaznacz: dziewczynka czy chłopiec." : !a.age ? "Zaznacz wiek." : ""
      case 3:
        return has(a.from, a.fromOther) ? "" : "Zaznacz, od kogo jest piosenka."
      case 4:
        return has(a.occ, a.occOther) ? "" : "Zaznacz okazję."
      case 5:
        return has(a.mood, a.moodOther) ? "" : "Zaznacz nastrój."
      case 6:
        return !has(a.style, a.styleOther) ? "Zaznacz styl muzyki." : !a.voice ? "Zaznacz, kto śpiewa." : ""
      case 7:
        return a.likes.length || a.likesOther.trim() ? "" : "Zaznacz przynajmniej jedną rzecz."
      case 9:
        if (!a.buyer.trim()) return "Wpisz swoje imię."
        if (!emailOk(a.email)) return "Wpisz poprawny e-mail."
        if (!phoneOk(a.phone)) return "Wpisz numer telefonu (9 cyfr)."
        if (!a.terms) return "Zaznacz akceptację regulaminu, żeby przejść dalej."
        return ""
      default:
        return ""
    }
  }
  const err = problem()

  const next = async () => {
    if (err) {
      setTouched(true)
      return
    }
    if (step < LAST) {
      setStep(step + 1)
      return
    }
    setSending(true)
    setSendErr("")
    try {
      const res = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: a, page: window.location.href }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.id) throw new Error(d.error || "lead")
      try {
        sessionStorage.setItem("bs-lead", d.id)
        localStorage.setItem("bs-lead", d.id)
      } catch {
        /* ignore */
      }
      router.push("/zamowienie")
    } catch {
      setSendErr("Nie udało się zapisać. Sprawdź połączenie z internetem i spróbuj jeszcze raz.")
      setSending(false)
    }
  }

  if (!ready) return <div className="page" />

  if (step === 0) {
    return (
      <div className="page" style={{ display: "flex", flexDirection: "column", padding: "16px 24px 28px", minHeight: "100dvh" }}>
        <Link href="/" className="logo" style={{ fontSize: 22 }}>Bambi Song</Link>
        <div style={{ flex: 1, minHeight: 40 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h1 className="h1" style={{ fontSize: 34 }}>Stwórz piosenkę, którą Twoje dziecko zapamięta na lata</h1>
          <p style={{ margin: 0, fontSize: 18 }} className="muted">9 krótkich pytań. Na każde możesz wrócić i je poprawić.</p>
          <div style={{ padding: "10px 12px", borderRadius: 16, background: "var(--surface)", border: "1px solid var(--line)" }}>
            <MiniPlayer title="Posłuchaj przykładu" sub={`${HERO_DEMO.title.replace(" (4)", "")} ${HERO_DEMO.from}`} src={HERO_DEMO.audio} dark />
          </div>
          <button className="btn" style={{ marginTop: 4 }} onClick={() => setStep(1)}>Zaczynamy</button>
          <p className="price-note">{PRICES.song} zł · płacisz dopiero na końcu</p>
        </div>
      </div>
    )
  }

  const showErr = touched && !!err

  return (
    <div className="page" style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <div style={{ padding: "12px 16px 10px", display: "flex", flexDirection: "column", gap: 10, flex: "none" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
          <button type="button" onClick={() => setStep(step - 1)} style={{ border: 0, background: "transparent", padding: "8px 4px", fontWeight: 800, fontSize: 15, display: "inline-flex", alignItems: "center", gap: 4 }} aria-label="Wróć do poprzedniego pytania">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            Wstecz
          </button>
          <span style={{ fontWeight: 800, fontSize: 15 }} className="muted">Krok {step} z {LAST}</span>
        </div>
        <div style={{ height: 8, borderRadius: 999, background: "var(--line)" }} role="progressbar" aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={step} aria-label="Postęp">
          <div style={{ height: 8, borderRadius: 999, width: `${Math.round((step / LAST) * 100)}%`, background: "var(--accent)", transition: "width .25s" }} />
        </div>
      </div>

      <div ref={scroller} style={{ flex: 1, padding: "8px 20px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
        {step === 1 && (
          <>
            <Head title="Jak ma na imię dziecko?" sub="Imię usłyszysz w piosence kilka razy." />
            <label className="field">Imię dziecka<input className="input" value={a.name} onChange={(e) => set("name", e.target.value)} placeholder="np. Zuzia" maxLength={40} autoComplete="off" aria-invalid={showErr} /></label>
            <label className="field">Zdrobnienie (jeśli chcesz)<input className="input" value={a.nick} onChange={(e) => set("nick", e.target.value)} placeholder="np. Zuzanka, Żabka" maxLength={60} /></label>
            <label className="field">Jak się wymawia? (jeśli nietypowo)<input className="input" value={a.pron} onChange={(e) => set("pron", e.target.value)} placeholder="np. Ni-ko-la, akcent na „ko”" maxLength={80} /></label>
          </>
        )}
        {step === 2 && (
          <>
            <Head title={`Kim jest ${kid}?`} />
            <Tiles items={OPTIONS.sex} value={a.sex} onPick={(v) => pick("sex", v)} cols={2} h={64} />
            <div style={{ fontWeight: 800, fontSize: 16 }}>Ile ma lat?</div>
            <Tiles items={OPTIONS.age} value={a.age} onPick={(v) => pick("age", v)} cols={5} center />
          </>
        )}
        {step === 3 && (
          <>
            <Head title="Od kogo jest piosenka?" />
            <Tiles items={OPTIONS.from} value={a.fromOther ? "" : a.from} onPick={(v) => { pick("from", v); set("fromOther", ""); setOtherOpen((o) => ({ ...o, from: false })) }} cols={3} center />
            <Other open={!!otherOpen.from} onToggle={() => toggleOther("from", "fromOther")} value={a.fromOther} onChange={(v) => set("fromOther", v)} ph="np. Prababcia Jadzia" center />
            <label className="field">Jak {kid} Cię nazywa?<input className="input" value={a.callMe} onChange={(e) => set("callMe", e.target.value)} placeholder="np. Babcia Ela, Dziadziuś" maxLength={60} /></label>
          </>
        )}
        {step === 4 && (
          <>
            <Head title="Na jaką okazję?" />
            <Tiles items={OPTIONS.occ} value={a.occOther ? "" : a.occ} onPick={(v) => { pick("occ", v); set("occOther", ""); setOtherOpen((o) => ({ ...o, occ: false })) }} cols={2} h={64} />
            <Other open={!!otherOpen.occ} onToggle={() => toggleOther("occ", "occOther")} value={a.occOther} onChange={(v) => set("occOther", v)} ph="np. pierwszy dzień w przedszkolu" h={64} />
          </>
        )}
        {step === 5 && (
          <>
            <Head title="Jaki ma być nastrój?" />
            <Tiles items={OPTIONS.mood} value={a.moodOther ? "" : a.mood} onPick={(v) => { pick("mood", v); set("moodOther", ""); setOtherOpen((o) => ({ ...o, mood: false })) }} cols={1} h={60} />
            <Other open={!!otherOpen.mood} onToggle={() => toggleOther("mood", "moodOther")} value={a.moodOther} onChange={(v) => set("moodOther", v)} ph="np. trochę jak marsz" h={60} />
          </>
        )}
        {step === 6 && (
          <>
            <Head title="W jakim stylu?" />
            <Tiles items={OPTIONS.style} value={a.styleOther ? "" : a.style} onPick={(v) => { pick("style", v); set("styleOther", ""); setOtherOpen((o) => ({ ...o, style: false })) }} cols={1} h={60} />
            <Other open={!!otherOpen.style} onToggle={() => toggleOther("style", "styleOther")} value={a.styleOther} onChange={(v) => set("styleOther", v)} ph="np. jak szanta" h={60} />
            <div style={{ fontWeight: 800, fontSize: 16 }}>Kto śpiewa?</div>
            <Tiles items={OPTIONS.voice} value={a.voice} onPick={(v) => pick("voice", v)} cols={2} center />
          </>
        )}
        {step === 7 && (
          <>
            <Head title={`Co ${kid} lubi?`} sub="Zaznacz kilka rzeczy – trafią do piosenki." />
            <Tiles items={OPTIONS.likes} value={a.likes} onPick={toggleLike} h={48} />
            <Other open={!!otherOpen.likes} onToggle={() => toggleOther("likes", "likesOther")} value={a.likesOther} onChange={(v) => set("likesOther", v)} ph="np. bańki mydlane, jabłka" h={48} />
            <p style={{ margin: 0, padding: "12px 14px", borderRadius: 14, background: "var(--surface2)", fontSize: 15 }} className="muted">
              Bez nazw postaci z bajek i filmów – opisz po swojemu, np. „misie”, „księżniczki”, „wyścigówki”.
            </p>
          </>
        )}
        {step === 8 && (
          <>
            <Head title="Coś tylko Waszego" sub="To te szczegóły sprawiają, że piosenka jest naprawdę osobista. Możesz pominąć." />
            <label className="field">Przytulanka albo ulubiona zabawka<input className="input" value={a.toy} onChange={(e) => set("toy", e.target.value)} placeholder="np. miś Bubu" maxLength={80} /></label>
            <label className="field">Zwierzątko w domu<input className="input" value={a.pet} onChange={(e) => set("pet", e.target.value)} placeholder="np. kot Mruczek" maxLength={80} /></label>
            <label className="field">Wspólny rytuał, powiedzonko, miejsce<textarea className="input" rows={3} value={a.ritual} onChange={(e) => set("ritual", e.target.value)} placeholder="np. mówię na nią „Żabko”, co sobotę jemy naleśniki" maxLength={400} /></label>
          </>
        )}
        {step === 9 && (
          <>
            <Head title="Gdzie wysłać piosenkę?" sub="Link wyślemy e-mailem i SMS-em. Zwykle w 2 godziny, najpóźniej w 24 h." />
            <label className="field">Twoje imię<input className="input" value={a.buyer} onChange={(e) => set("buyer", e.target.value)} placeholder="np. Ela" autoComplete="given-name" maxLength={60} /></label>
            <label className="field">E-mail<input className="input" type="email" value={a.email} onChange={(e) => set("email", e.target.value)} placeholder="np. ela@poczta.pl" autoComplete="email" inputMode="email" maxLength={120} aria-invalid={touched && !emailOk(a.email)} /></label>
            <label className="field">Telefon do SMS-a<input className="input" type="tel" value={a.phone} onChange={(e) => set("phone", e.target.value)} placeholder="np. 600 100 200" autoComplete="tel-national" inputMode="tel" maxLength={16} aria-invalid={touched && !phoneOk(a.phone)} /></label>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 4 }}>
              <label className="check">
                <input type="checkbox" checked={a.terms} onChange={(e) => set("terms", e.target.checked)} />
                <span>
                  Akceptuję <Link href="/regulamin" target="_blank" className="link" style={{ fontWeight: 700 }}>regulamin</Link> i <Link href="/polityka-prywatnosci" target="_blank" className="link" style={{ fontWeight: 700 }}>politykę prywatności</Link> <b style={{ color: "var(--accent-text)" }}>(wymagane)</b>
                </span>
              </label>
              <label className="check">
                <input type="checkbox" checked={a.remind} onChange={(e) => set("remind", e.target.checked)} />
                <span>Możecie przypomnieć mi e-mailem lub SMS-em o niedokończonym zamówieniu <span className="muted">(opcjonalnie)</span></span>
              </label>
            </div>
          </>
        )}
      </div>

      <div className="sticky-bar" style={{ background: "var(--bg)", boxShadow: "none", gap: 8 }}>
        {showErr && <div className="err" role="alert" style={{ textAlign: "center" }}>{err}</div>}
        {sendErr && <div className="err" role="alert" style={{ textAlign: "center" }}>{sendErr}</div>}
        <button className="btn" style={{ minHeight: 58, fontSize: 18 }} onClick={next} disabled={sending}>
          {step < LAST ? "Dalej" : sending ? "Zapisuję…" : verse ? `Zobacz tekst piosenki dla ${kidGen}` : "Przejdź do podsumowania"}
        </button>
        {step === 8 && (
          <button type="button" onClick={() => setStep(9)} style={{ minHeight: 44, border: 0, background: "transparent", fontWeight: 800, fontSize: 16 }} className="muted">
            Pomiń ten krok
          </button>
        )}
      </div>
    </div>
  )
}

function Head({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h1 className="h2" style={{ lineHeight: 1.15 }}>{title}</h1>
      {sub && <p style={{ margin: "6px 0 0" }} className="muted">{sub}</p>}
    </div>
  )
}
