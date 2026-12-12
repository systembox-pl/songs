"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { HERO_DEMO, IMG } from "@/lib/content"
import { PRICES } from "@/lib/catalog"
import { EMPTY, MAX_KIDS, MSG_MAX, OPTIONS, emailOk, forms, genitive, joinPl, kidNames, loadAnswers, messagePlaceholder, phoneOk, saveAnswers, type Answers } from "@/lib/quiz"
import { metaIds, newEventId, pixelTrack, trackBoth } from "@/lib/meta-client"
import { gaEvent } from "@/lib/ga-client"
import { optionLabel, type OptField } from "@/lib/i18n"
import { BackIcon, PauseIcon, PlayIcon, TopBar, usePlayer } from "./ui"

const LAST = 9

// ikony „Co lubi” – wg kodu odpowiedzi
const ICONS: Record<string, string> = {
  animals: "M8.5 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15.5 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 14a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 5 14zM19 14a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM12 12c-3 0-5 3.5-5 5.5S9 20 12 20s5-.5 5-2.5S15 12 12 12z",
  dinosaurs: "M4 19v-4c0-3 2-5 5-5h3l2-4h3a3 3 0 0 1 0 6h-2v7M8 19v-4M12 19v-4M4 15c-1 0-2-1-2-2",
  space: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 15c-1.5 2 0 3 3 2.4l12-5.8c3-1.6 4-3.4 2.6-4.1-1-.5-2.6-.2-4.6.5",
  dance: "M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 10l6-2 6 2M12 8v6l-4 7M12 14l4 7",
  drawing: "M4 20l4-1 11-11-3-3L5 16zM14 7l3 3",
  blocks: "M4 13h7v7H4zM13 13h7v7h-7zM8.5 4h7v7h-7z",
  sea: "M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2",
  cars: "M3 16v-4l2-5h14l2 5v4H3zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
}

type TilesProps = { items: string[]; value: string | string[]; onPick: (v: string) => void; cols: number; h: number; center?: boolean; icons?: boolean; label?: string; field?: OptField }
/** Kafelki odpowiedzi: zapisujemy kod (v), pokazujemy etykietę w języku rynku (field → messages/<lang>.ts). */
function Tiles({ items, value, onPick, cols, h, center, icons, label, field }: TilesProps) {
  const on = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v)
  return (
    <div role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 10 }}>
      {items.map((v) => (
        <button key={v} type="button" className={`tile${center ? " center" : ""}`} aria-pressed={on(v)} onClick={() => onPick(v)} style={{ minHeight: h }}>
          {icons && ICONS[v] && (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} aria-hidden="true">
              <path d={ICONS[v]} />
            </svg>
          )}
          <span style={{ flex: center ? undefined : 1 }}>{field ? optionLabel(field, v) : v}</span>
          {on(v) && !center && (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          )}
        </button>
      ))}
    </div>
  )
}

function Other({ open, onToggle, value, onChange, ph, h, center }: { open: boolean; onToggle: () => void; value: string; onChange: (v: string) => void; ph: string; h: number; center?: boolean }) {
  return (
    <>
      <button type="button" className="tile other" aria-expanded={open} onClick={onToggle} style={{ minHeight: h, justifyContent: center ? "center" : "flex-start" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Inne – wpisz
      </button>
      {open && <input className="input" type="text" placeholder={ph} aria-label="Wpisz po swojemu" value={value} onChange={(e) => onChange(e.target.value)} maxLength={120} autoFocus style={{ borderColor: "#FF5B3A", fontSize: 17 }} />}
    </>
  )
}

export function Quiz() {
  const router = useRouter()
  const params = useSearchParams()
  const [a, setA] = useState<Answers>(EMPTY)
  const [step, setStep] = useState(0)
  const [ready, setReady] = useState(false)
  const [other, setOther] = useState<Record<string, boolean>>({})
  const [extra, setExtra] = useState(false)
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendErr, setSendErr] = useState("")
  const player = usePlayer(HERO_DEMO.audio)

  // Start: odpowiedzi z pamięci + parametry ze strony głównej (?imie=, ?krok=, ?rodzenstwo=1)
  useEffect(() => {
    const next = loadAnswers()
    const imie = params.get("imie")?.trim()
    // Imię ze strony głównej = nowe zamówienie dla jednego dziecka. Rodzeństwo z poprzedniej
    // wizyty (zapisane w przeglądarce) usuwamy, bo krok 1 jest wtedy pomijany i puste pole zostałoby niewidoczne.
    if (imie) {
      const name = imie.slice(0, 40)
      const prev = next.kids[0]
      const same = prev && prev.name.trim().toLowerCase() === name.toLowerCase()
      next.kids = [same ? { ...prev, name } : { name, sex: "", age: "" }]
    }
    if (params.get("rodzenstwo") === "1" && next.kids.length < 2) next.kids = [...next.kids, { name: "", sex: "", age: "" }]
    setA(next)
    const krok = Number(params.get("krok"))
    if (imie) setStep(2)
    else if (krok >= 1 && krok <= LAST) setStep(krok)
    setOther({ from: !!next.fromOther, occ: !!next.occOther, mood: !!next.moodOther, style: !!next.styleOther, likes: !!next.likesOther })
    setReady(true)
    // Meta: start quizu = „Wyświetl zawartość” (raz na wizytę)
    try {
      if (!sessionStorage.getItem("bs-vc")) {
        sessionStorage.setItem("bs-vc", "1")
        trackBoth("ViewContent", { content_name: "quiz" })
        gaEvent("quiz_start")
      }
    } catch {
      /* ignore */
    }
  }, [params])

  useEffect(() => {
    if (ready) saveAnswers(a)
  }, [a, ready])

  useEffect(() => {
    window.scrollTo({ top: 0 })
    setTouched(false)
    setExtra(false)
  }, [step])

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }))
  const setKid = (i: number, k: "name" | "sex" | "age", v: string) => setA((p) => ({ ...p, kids: p.kids.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }))
  const pickOne = (k: "from" | "occ" | "mood" | "style", v: string, otherKey: "fromOther" | "occOther" | "moodOther" | "styleOther", group: string) => {
    setA((p) => {
      const n = { ...p, [k]: v, [otherKey]: "" }
      if (k === "mood" && v === "calm" && !p.style && !p.styleOther) n.style = "lullaby" // COPY krok 6
      return n
    })
    setOther((o) => ({ ...o, [group]: false }))
  }
  const toggleOther = (group: string, key: "fromOther" | "occOther" | "moodOther" | "styleOther" | "likesOther") => {
    if (other[group]) set(key, "")
    setOther((o) => ({ ...o, [group]: !o[group] }))
  }
  const toggleLike = (v: string) => setA((p) => ({ ...p, likes: p.likes.includes(v) ? p.likes.filter((x) => x !== v) : [...p.likes, v] }))

  const f = forms(a)
  const names = kidNames(a)
  const many = names.length > 1
  const M = f.M || "dziecko"
  const has = (m: string, o: string) => !!(m || o.trim())

  const problemAt = (st: number): string => {
    switch (st) {
      case 1:
        return a.kids.every((k) => k.name.trim()) ? "" : many || a.kids.length > 1 ? "Wpisz imiona wszystkich dzieci (albo usuń puste pole)." : "Wpisz imię dziecka."
      case 2:
        return a.kids.every((k) => k.sex) ? (a.kids.every((k) => k.age) ? "" : "Zaznacz wiek.") : "Zaznacz: dziewczynka czy chłopiec."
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
      case 8:
        return a.message.trim() ? "" : "Napisz choć jedno zdanie – bez niego piosenka będzie mniej Wasza."
      case 9:
        if (!a.buyer.trim()) return "Wpisz swoje imię."
        if (!emailOk(a.email)) return "Wpisz poprawny e-mail."
        if (!phoneOk(a.phone)) return "Wpisz numer telefonu (9 cyfr)."
        if (!a.terms) return "Zaznacz akceptację regulaminu, żeby przejść dalej"
        return ""
      default:
        return ""
    }
  }
  const err = problemAt(step)
  // powrót z koszyka („Edytuj personalizację”): po poprawce wracamy od razu, bez przeklikiwania wszystkich kroków
  const fromCart = params.get("z") === "koszyk"
  const allOk = Array.from({ length: LAST }, (_, i) => problemAt(i + 1)).every((x) => !x)
  const backToCart = () => {
    if (!allOk) return setTouched(true)
    saveAnswers(a)
    router.push("/zamowienie")
  }
  const blocked = (step === 8 && !a.message.trim()) || (step === 9 && !a.terms)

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
      const eventId = newEventId("lead")
      const res = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: a, page: window.location.href, eventId, ...metaIds() }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.id) throw new Error(d.error || "lead")
      pixelTrack("CompleteRegistration", eventId, { content_name: "quiz" })
      gaEvent("generate_lead", { lead_source: "quiz" })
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

  // ---------- START ----------
  if (step === 0) {
    const g = names[0] ? genitive(names[0], a.kids[0]?.sex ?? "") : null
    return (
      <div className="page" style={{ display: "flex", flexDirection: "column" }}>
        <TopBar />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "18px 24px 26px", gap: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={IMG.start} alt="Dziecko w piżamie przytula misia" width={210} height={265} style={{ width: 210, height: "auto", display: "block" }} />
          <h1 className="h1" style={{ marginTop: 6, fontSize: 32 }}>{g && !many ? `Stwórz piosenkę dla ${g}` : "Stwórz piosenkę z imieniem dziecka"}</h1>
          <p style={{ margin: 0, fontSize: 18 }} className="muted">9 krótkich pytań. Na każde możesz wrócić i je poprawić.</p>
          <div style={{ flex: 1, minHeight: 12 }} />
          <button className="btn" style={{ fontSize: 20 }} onClick={() => setStep(1)}>Zaczynamy</button>
          <button className="text-btn" onClick={player.toggle}>
            {player.playing ? <PauseIcon /> : <PlayIcon />}
            {player.playing ? `${HERO_DEMO.title} · ${player.time} / 0:25` : "Posłuchaj przykładu"}
          </button>
          <p className="note" style={{ fontSize: 14 }}>{PRICES.song} zł · płacisz na końcu · bez zakładania konta</p>
        </div>
      </div>
    )
  }

  // ---------- KROKI ----------
  const title = (() => {
    switch (step) {
      case 1: return a.kids.length > 1 ? "Jak mają na imię dzieci?" : "Jak ma na imię dziecko?"
      case 2: return many ? "Powiedz nam o dzieciach" : `${M} to…`
      case 3: return "Od kogo jest piosenka?"
      case 4: return "Na jaką okazję?"
      case 5: return "Jaki ma być nastrój?"
      case 6: return "W jakim stylu?"
      case 7: return many ? `Co lubią ${M}?` : `Co ${M} lubi?`
      case 8: return many ? "Twoje słowa do dzieci" : f.D ? `Twoje słowa do ${f.D}` : "Twoje słowa do dziecka"
      default: return "Gdzie wysłać piosenkę?"
    }
  })()
  const sub: Record<number, string> = {
    1: "Imię usłyszysz w piosence kilka razy.",
    2: "Płeć potrzebna nam do poprawnej odmiany w tekście.",
    7: "Zaznacz 2–4 rzeczy – trafią do piosenki.",
    8: "To najważniejsza część. Wpleciemy Twoje słowa w piosenkę.",
    9: "Link wyślemy e-mailem i SMS-em. Zwykle w 2 godziny, najpóźniej w 24 h.",
  }
  const showErr = touched && !!err

  return (
    <div className="page" style={{ display: "flex", flexDirection: "column" }}>
      <TopBar />
      <div style={{ flex: "none", padding: "10px 16px 4px", display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={() => setStep(step - 1)} aria-label="Wstecz" style={{ width: 44, height: 44, flex: "none", border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BackIcon />
        </button>
        <span style={{ fontWeight: 800, fontSize: 15, whiteSpace: "nowrap" }}>Krok {step} z {LAST}</span>
        <div style={{ flex: 1, height: 10, borderRadius: 999, background: "#F2E6CC" }} role="progressbar" aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={step} aria-label="Postęp">
          <div style={{ height: 10, borderRadius: 999, width: `${Math.round((step / LAST) * 100)}%`, background: "var(--yellow)", transition: "width .25s" }} />
        </div>
      </div>

      <div style={{ flex: 1, padding: "14px 24px 16px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ textAlign: "center" }}>
          <h1 className="h1" style={{ fontSize: 30, lineHeight: 1.1 }}>{title}</h1>
          {sub[step] && <p style={{ margin: "6px 0 0" }} className="muted">{sub[step]}</p>}
        </div>

        {step === 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {a.kids.map((k, i) => (
              <label key={i} className="field">
                <span style={{ display: "flex", justifyContent: "space-between" }}>
                  {["Imię dziecka", "Imię drugiego dziecka", "Imię trzeciego dziecka"][i]}
                  {i > 0 && (
                    <button type="button" onClick={() => setA((p) => ({ ...p, kids: p.kids.filter((_, j) => j !== i) }))} className="link" style={{ border: 0, background: "transparent", padding: 0, fontSize: 15 }}>
                      Usuń
                    </button>
                  )}
                </span>
                <input className="input" type="text" placeholder={["np. Zosia", "np. Antek", "np. Lena"][i]} value={k.name} onChange={(e) => setKid(i, "name", e.target.value)} maxLength={40} autoComplete="off" aria-invalid={showErr && !k.name.trim()} style={{ minHeight: 58, borderRadius: 16, fontSize: 19, fontWeight: 700 }} />
              </label>
            ))}
            {a.kids.length < MAX_KIDS ? (
              <button type="button" className="text-btn link" style={{ alignSelf: "flex-start" }} onClick={() => setA((p) => ({ ...p, kids: [...p.kids, { name: "", sex: "", age: "" }] }))}>
                + Dodaj rodzeństwo (jedna wspólna piosenka)
              </button>
            ) : (
              <p style={{ margin: 0, fontSize: 15 }} className="muted">W jednej piosence zmieścimy do trojga dzieci.</p>
            )}
            <button type="button" className="text-btn muted u" style={{ alignSelf: "flex-start", fontWeight: 700, fontSize: 15 }} aria-expanded={extra || !!a.nick || !!a.pron} onClick={() => setExtra(!extra)}>
              Zdrobnienie albo nietypowa wymowa?
            </button>
            {(extra || a.nick || a.pron) && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input className="input" type="text" placeholder="Zdrobnienie lub przezwisko, np. Zosieńka" aria-label="Zdrobnienie lub przezwisko" value={a.nick} onChange={(e) => set("nick", e.target.value)} maxLength={60} style={{ fontSize: 17 }} />
                <input className="input" type="text" placeholder="Jak się wymawia? np. Ni-ko-la" aria-label="Jak się wymawia" value={a.pron} onChange={(e) => set("pron", e.target.value)} maxLength={80} style={{ fontSize: 17 }} />
                <span className="hint">np. Ni-ko-la, akcent na „ko”. Dzięki temu imię zabrzmi tak, jak mówicie w domu.</span>
              </div>
            )}
          </div>
        )}

        {step === 2 &&
          a.kids.map((k, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 10, ...(many ? { padding: 14, borderRadius: 18, background: "#fff" } : {}) }}>
              {many && <div style={{ fontWeight: 800, fontSize: 18, textAlign: "center" }}>{k.name}</div>}
              <Tiles field="sex" items={OPTIONS.sex} value={k.sex} onPick={(v) => setKid(i, "sex", v)} cols={2} h={many ? 50 : 60} center label="Płeć" />
              <div style={{ fontWeight: 800, fontSize: 17, textAlign: "center" }}>{many ? "Wiek" : `Ile ${k.name || "dziecko"} ma lat?`}</div>
              <Tiles items={OPTIONS.age} value={k.age} onPick={(v) => setKid(i, "age", v)} cols={5} h={many ? 46 : 54} center label="Wiek" />
            </div>
          ))}

        {step === 3 && (
          <>
            <Tiles field="from" items={OPTIONS.from} value={a.fromOther ? "" : a.from} onPick={(v) => pickOne("from", v, "fromOther", "from")} cols={3} h={54} center label="Od kogo" />
            <Other open={!!other.from} onToggle={() => toggleOther("from", "fromOther")} value={a.fromOther} onChange={(v) => set("fromOther", v)} ph="np. Prababcia Jadzia" h={54} center />
            <label className="field">
              {many ? "Jak dzieci Cię nazywają?" : `Jak ${M} Cię nazywa?`}
              <input className="input" type="text" placeholder="np. Mamusia" value={a.callMe} onChange={(e) => set("callMe", e.target.value)} maxLength={60} />
            </label>
          </>
        )}

        {step === 4 && (
          <>
            <Tiles field="occ" items={OPTIONS.occ} value={a.occOther ? "" : a.occ} onPick={(v) => pickOne("occ", v, "occOther", "occ")} cols={2} h={60} label="Okazja" />
            <Other open={!!other.occ} onToggle={() => toggleOther("occ", "occOther")} value={a.occOther} onChange={(v) => set("occOther", v)} ph="np. pierwszy dzień w przedszkolu" h={60} />
          </>
        )}

        {step === 5 && (
          <>
            <Tiles field="mood" items={OPTIONS.mood} value={a.moodOther ? "" : a.mood} onPick={(v) => pickOne("mood", v, "moodOther", "mood")} cols={1} h={58} label="Nastrój" />
            <Other open={!!other.mood} onToggle={() => toggleOther("mood", "moodOther")} value={a.moodOther} onChange={(v) => set("moodOther", v)} ph="np. trochę jak marsz" h={58} />
          </>
        )}

        {step === 6 && (
          <>
            <Tiles field="style" items={OPTIONS.style} value={a.styleOther ? "" : a.style} onPick={(v) => pickOne("style", v, "styleOther", "style")} cols={1} h={56} label="Styl" />
            <Other open={!!other.style} onToggle={() => toggleOther("style", "styleOther")} value={a.styleOther} onChange={(v) => set("styleOther", v)} ph="np. jak szanta" h={56} />
            <div style={{ fontWeight: 800, fontSize: 17, textAlign: "center" }}>Kto śpiewa?</div>
            <Tiles field="voice" items={OPTIONS.voice} value={a.voice} onPick={(v) => set("voice", v)} cols={2} h={54} center label="Głos" />
          </>
        )}

        {step === 7 && (
          <>
            <Tiles field="likes" items={OPTIONS.likes} value={a.likes} onPick={toggleLike} cols={2} h={60} icons label="Co lubi" />
            <Other open={!!other.likes} onToggle={() => toggleOther("likes", "likesOther")} value={a.likesOther} onChange={(v) => set("likesOther", v)} ph={many ? "np. Zosia koty, Antek dinozaury" : "np. bańki mydlane, koparki"} h={60} />
            {many && <p style={{ margin: 0, fontSize: 15 }} className="muted">Możesz dopisać, kto co lubi – np. „Zosia koty, Antek dinozaury”.</p>}
            <p style={{ margin: 0, fontSize: 15 }} className="muted">Bez postaci z bajek i filmów – opisz po swojemu, np. „misie”, „księżniczki”, „wyścigówki”.</p>
          </>
        )}

        {step === 8 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label htmlFor="msg" style={{ fontWeight: 800, fontSize: 17 }}>
              {many ? `Co chcesz, żeby dzieci ${f.heard} od Ciebie?` : `Co chcesz, żeby ${M} ${f.heard} od Ciebie?`}
            </label>
            <textarea id="msg" className="input" rows={3} maxLength={MSG_MAX} placeholder={messagePlaceholder(a.fromOther ? "" : a.from)} value={a.message} onChange={(e) => set("message", e.target.value)} aria-invalid={showErr} style={{ minHeight: 110, borderRadius: 16, borderColor: "#FF5B3A" }} />
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14 }} className="muted">
              <span>Jedno, dwa zdania. Tak, jak mówisz na co dzień – nie musi być wierszem.</span>
              <span style={{ whiteSpace: "nowrap" }}>{a.message.length}/{MSG_MAX}</span>
            </div>
            <button type="button" className="text-btn muted u" style={{ alignSelf: "flex-start", marginTop: 6, fontWeight: 700, fontSize: 15 }} aria-expanded={extra || !!(a.toy || a.pet || a.ritual)} onClick={() => setExtra(!extra)}>
              Jeszcze kilka szczegółów (jeśli chcesz)
            </button>
            {(extra || a.toy || a.pet || a.ritual) && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input className="input" type="text" placeholder="Przytulanka albo ulubiona zabawka" aria-label="Przytulanka albo ulubiona zabawka" value={a.toy} onChange={(e) => set("toy", e.target.value)} maxLength={80} style={{ fontSize: 17 }} />
                <input className="input" type="text" placeholder="Zwierzątko w domu" aria-label="Zwierzątko w domu" value={a.pet} onChange={(e) => set("pet", e.target.value)} maxLength={80} style={{ fontSize: 17 }} />
                <input className="input" type="text" placeholder="Wspólny rytuał, powiedzonko, miejsce" aria-label="Wspólny rytuał, powiedzonko, miejsce" value={a.ritual} onChange={(e) => set("ritual", e.target.value)} maxLength={200} style={{ fontSize: 17 }} />
              </div>
            )}
          </div>
        )}

        {step === 9 && (
          <>
            <label className="field">Twoje imię<input className="input" value={a.buyer} onChange={(e) => set("buyer", e.target.value)} placeholder="np. Ela" autoComplete="given-name" maxLength={60} /></label>
            <label className="field">
              E-mail
              <input className="input" type="email" value={a.email} onChange={(e) => set("email", e.target.value)} placeholder="np. ela@poczta.pl" autoComplete="email" inputMode="email" maxLength={120} aria-invalid={touched && !emailOk(a.email)} />
              <span className="hint">Sprawdź literówki – na ten adres przyjdzie piosenka.</span>
            </label>
            <label className="field">
              Telefon
              <input className="input" type="tel" value={a.phone} onChange={(e) => set("phone", e.target.value)} placeholder="np. 600 100 200" autoComplete="tel-national" inputMode="tel" maxLength={16} aria-invalid={touched && !phoneOk(a.phone)} />
              <span className="hint">Wyślemy SMS z linkiem.</span>
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label className="check">
                <input type="checkbox" checked={a.terms} onChange={(e) => set("terms", e.target.checked)} />
                <span>
                  Akceptuję <Link href="/regulamin" target="_blank" className="link u" style={{ fontWeight: 700 }}>regulamin</Link> i <Link href="/polityka-prywatnosci" target="_blank" className="link u" style={{ fontWeight: 700 }}>politykę prywatności</Link> (wymagane)
                </span>
              </label>
              <label className="check">
                <input type="checkbox" checked={a.remind} onChange={(e) => set("remind", e.target.checked)} />
                <span>Przypomnijcie mi e-mailem lub SMS-em, jeśli nie dokończę zamówienia (opcjonalnie)</span>
              </label>
            </div>
          </>
        )}
      </div>

      <div style={{ flex: "none", position: "sticky", bottom: 0, background: "var(--bg)", padding: "10px 24px 22px", display: "flex", flexDirection: "column", gap: 6 }}>
        {showErr && !blocked && <div className="err" role="alert">{err}</div>}
        {sendErr && <div className="err" role="alert">{sendErr}</div>}
        <button className="btn" onClick={next} disabled={sending || blocked}>
          {step < LAST ? "Dalej" : sending ? "Zapisuję…" : "Przejdź do zamówienia"}
        </button>
        {blocked && <div className="note" style={{ fontSize: 14 }}>{err}</div>}
        {fromCart && step < LAST && (
          <button className="text-btn u" style={{ alignSelf: "center", fontSize: 15 }} onClick={backToCart} disabled={!allOk}>
            Zapisz i wróć do zamówienia
          </button>
        )}
      </div>
    </div>
  )
}

// Wspólne nazwy dzieci dla innych ekranów
export const namesLabel = (a: Answers) => joinPl(kidNames(a))
