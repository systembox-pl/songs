"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { DEFAULT_PACKAGE, PRICES, getPackage, isPackageId, packageValue, zl, type PackageId } from "@/lib/catalog"
import { HERO_DEMO, IMG } from "@/lib/content"
import { forms, loadAnswers, val, type Answers } from "@/lib/quiz"
import { metaIds, newEventId, pixelTrack } from "@/lib/meta-client"
import { gaEvent, netPLN } from "@/lib/ga-client"
import { BackIcon, PauseIcon, PayRow, PlayIcon, TopBar, usePlayer } from "./ui"
import { PackagePicker, type Info, type InfoId } from "./packages"

export const ORDER_KEY = "bs-order"
export const SECOND_KEY = "bs-second" // sesja Stripe opłaconego zamówienia → druga piosenka 37 zł
const PKG_KEY = "bs-pkg" // wybrany pakiet (powrót z edycji personalizacji)

const DEMO_LEN = "0:25"

/** „Na urodziny” → „Urodziny” */
const occLabel = (s: string) => {
  const t = s.replace(/^Na\s+/i, "").trim()
  return t ? t[0].toUpperCase() + t.slice(1) : ""
}

/** Termin „do jutra, do godz. 05:41” (teraz + 24 h, Europe/Warsaw). Ostateczny termin liczy serwer od chwili opłacenia. */
function deadline(now = new Date()) {
  const d = new Date(now.getTime() + 24 * 3600 * 1000)
  return new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(d)
}

export function Order() {
  const router = useRouter()
  const player = usePlayer(HERO_DEMO.audio)
  const [a, setA] = useState<Answers | null>(null)
  const [leadId, setLeadId] = useState("")
  const [second, setSecond] = useState("")
  const [pkg, setPkg] = useState<PackageId>(DEFAULT_PACKAGE)
  const [time, setTime] = useState("")
  const [paying, setPaying] = useState(false)
  const [payErr, setPayErr] = useState("")
  const payLock = useRef(false)
  const pkgRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const ans = loadAnswers()
    let id = ""
    let sec = ""
    let saved: string | null = null
    try {
      id = sessionStorage.getItem("bs-lead") ?? localStorage.getItem("bs-lead") ?? ""
      sec = sessionStorage.getItem(SECOND_KEY) ?? ""
      saved = sessionStorage.getItem(PKG_KEY)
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
    const start = isPackageId(saved) ? saved : DEFAULT_PACKAGE
    if (isPackageId(saved)) setPkg(saved)
    setTime(deadline())
    const p = getPackage(start)
    gaEvent("view_cart", { currency: "PLN", value: netPLN(p.price), items: [{ item_id: p.id, item_name: p.name, price: netPLN(p.price), quantity: 1 }] })
  }, [router])

  // godzina terminu odświeżana co minutę
  useEffect(() => {
    const t = setInterval(() => setTime(deadline()), 30_000)
    return () => clearInterval(t)
  }, [])

  // analityka: sekcja pakietów pojawiła się na ekranie (raz)
  useEffect(() => {
    const el = pkgRef.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        gaEvent("package_selector_view", { currency: "PLN" })
        io.disconnect()
      }
    }, { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [a])

  if (!a) return <div className="page" />

  const f = forms(a)
  const isSecond = !!second && pkg === "basic"
  const basicPrice = second ? PRICES.secondSong : PRICES.song
  const price = pkg === "basic" ? basicPrice : getPackage(pkg).price
  const fullValue = packageValue(getPackage(pkg))

  const forLine = [f.D ? `Dla ${f.D}` : f.M, f.fromD ? `od ${f.fromD}` : f.fromM ? `od: ${f.fromM}` : ""].filter(Boolean).join(" ")
  const occStyle = [occLabel(val(a.occ, a.occOther)), val(a.style, a.styleOther)].filter(Boolean).join(" · ")
  const hero = f.N ? `${f.M}` : "Twoje dziecko"

  const infos: Record<InfoId, Info> = {
    video: {
      title: "Teledysk na YouTube",
      img: "/img/info-teledysk.webp",
      alt: "Telefon z teledyskiem ze zdjęciami rodzinnymi",
      text: <>Piosenka połączona z maksymalnie 10 zdjęciami dziecka. Otrzymasz niepubliczny link, którym możesz podzielić się z bliskimi.</>,
    },
    poster: {
      title: "Plakat piosenki",
      img: "/img/info-plakat.webp",
      ratio: "4 / 5",
      alt: "Plakat w ramce w stylu odtwarzacza muzyki z ilustracją i tytułem piosenki",
      text: <>Plakat z imieniem dziecka i tytułem piosenki w stylu odtwarzacza muzyki. Wydrukuj, opraw w ramkę i zachowaj na pamiątkę.</>,
    },
    card: {
      title: "Karta prezentowa",
      img: "/img/info-karta.webp",
      ratio: "4 / 5",
      alt: "Karta prezentowa z dedykacją i kodem QR",
      text: <>Karta z imieniem dziecka, dedykacją i kodem QR do odsłuchania piosenki. Wydrukuj ją i wręcz jako osobisty prezent.</>,
    },
    lyrics: {
      title: "Tekst piosenki do druku",
      img: "/img/info-tekst.webp",
      ratio: "4 / 5",
      alt: "Wydrukowany tekst piosenki w ozdobnej ramce",
      text: <>Pełny tekst piosenki w ozdobnej oprawie (PDF, A4). Do wspólnego śpiewania i na pamiątkę.</>,
    },
    tale: {
      title: "Bajka audio",
      img: "/img/info-bajka.webp",
      alt: "Okładka bajki z dzieckiem w roli głównej i słuchawki",
      text: <>{f.N ? <b>{f.M}</b> : "Twoje dziecko"} w roli głównej własnej magicznej przygody. 3–5 minut – idealna do słuchania przed snem.</>,
    },
  }

  const choose = (id: PackageId) => {
    if (id === pkg) return
    const p = getPackage(id)
    gaEvent("package_selected", { package_id: id, package_name: p.name, value: netPLN(id === "basic" ? basicPrice : p.price), currency: "PLN", previous_package_id: pkg })
    setPkg(id)
    try {
      sessionStorage.setItem(PKG_KEY, id)
    } catch {
      /* ignore */
    }
  }

  const pay = async () => {
    if (payLock.current) return
    payLock.current = true
    setPaying(true)
    setPayErr("")
    const p = getPackage(pkg)
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify({ leadId, package: pkg, items: p.items, kids: a.kids, email: a.email, total: price }))
    } catch {
      /* ignore */
    }
    try {
      const eventId = newEventId("checkout")
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: a, package: pkg, leadId, secondOf: isSecond ? second : undefined, eventId, url: window.location.href, ...metaIds() }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.url) throw new Error(d.error)
      gaEvent("begin_checkout", { currency: "PLN", value: netPLN(price), items: [{ item_id: pkg, item_name: p.name, price: netPLN(price), quantity: 1 }] })
      pixelTrack("InitiateCheckout", eventId, { value: netPLN(price), currency: "PLN", content_ids: [pkg], content_type: "product", num_items: 1 })
      window.location.href = d.url
    } catch {
      setPayErr("Nie udało się otworzyć płatności. Spróbuj jeszcze raz za chwilę.")
      setPaying(false)
      payLock.current = false
    }
  }

  return (
    <div className="page">
      <div style={{ padding: "14px 24px 0", textAlign: "center" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </div>
      <TopBar />
      <main style={{ padding: "6px 20px 28px", display: "flex", flexDirection: "column", gap: 14 }}>
        <Link href="/stworz?krok=1" style={{ alignSelf: "flex-start", minHeight: 44, display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800, fontSize: 15 }}>
          <BackIcon />
          Wróć do personalizacji
        </Link>

        <section aria-labelledby="cart-h" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h1 id="cart-h" className="h2" style={{ fontSize: 22 }}>Twoje zamówienie</h1>
          <div className="card" style={{ padding: 14, display: "flex", gap: 12, alignItems: "flex-start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={IMG.hero} alt="" width={56} height={51} style={{ width: 56, height: "auto", flex: "none", borderRadius: 12, background: "var(--cream)" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                <b style={{ fontSize: 16.5 }}>Spersonalizowana piosenka</b>
                <b style={{ fontSize: 16.5, whiteSpace: "nowrap" }}>{zl(basicPrice)}&nbsp;zł</b>
              </div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{forLine}</div>
              {occStyle && <div style={{ fontSize: 14 }} className="muted">{occStyle}</div>}
              <Link href="/stworz?krok=1" className="link u" style={{ fontSize: 14, display: "inline-flex", minHeight: 32, alignItems: "center" }}>Edytuj personalizację</Link>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "2px 4px" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flex: "none", marginTop: 2 }}>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            <div style={{ lineHeight: 1.35 }}>
              <b style={{ fontSize: 15 }}>Otrzymasz piosenkę do jutra, <span style={{ whiteSpace: "nowrap" }}>do godz. {time}</span></b>
              <div style={{ fontSize: 13.5 }} className="muted">Gotowy plik MP3 – link na e-mail i SMS. Na zawsze.</div>
            </div>
          </div>
          <button onClick={player.toggle} className="text-btn" style={{ alignSelf: "flex-start", gap: 10, fontSize: 15, minHeight: 40, paddingLeft: 2 }}>
            <span style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--yellow)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              {player.playing ? <PauseIcon /> : <PlayIcon />}
            </span>
            {player.playing ? `Tak brzmią nasze piosenki · ${player.time} / ${DEMO_LEN}` : `Tak brzmią nasze piosenki · ${DEMO_LEN}`}
          </button>
        </section>

        <section ref={pkgRef} aria-labelledby="pkg-h" style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
          <div>
            <h2 id="pkg-h" className="h2" style={{ fontSize: 22 }}>Podaruj więcej niż piosenkę ❤️</h2>
            <p style={{ margin: "4px 0 0", fontSize: 15 }} className="muted">Szukasz naprawdę wyjątkowego prezentu? Odkryj nasze pakiety i podaruj jeszcze więcej niezapomnianych chwil.</p>
          </div>
          <PackagePicker
            value={pkg}
            onChange={choose}
            infos={infos}
            taleLine={`${hero} ${f.role} · 3–5 minut`}
            basicPrice={basicPrice}
            basicNote={second ? `Druga piosenka: ${PRICES.secondSong} zł zamiast ${PRICES.song} zł` : undefined}
            onInfo={(id) => gaEvent("package_info_opened", { product_info_id: id, package_id: pkg })}
          />
        </section>

        <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "14px 0 6px", width: "100%" }} />

        <section aria-label="Płatność" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <p style={{ margin: 0, fontSize: 13.5, textAlign: "center" }} className="muted">Jednorazowa płatność, bez abonamentu.</p>
          <button className="btn" onClick={pay} disabled={paying} aria-live="polite" style={{ whiteSpace: "nowrap", fontSize: "clamp(16px, 5vw, 19px)", gap: 6, padding: "0 12px" }}>
            {paying ? (
              "Otwieram płatność…"
            ) : (
              <>
                Zamawiam i płacę
                {pkg !== "basic" && fullValue > price && <s>{zl(fullValue)}&nbsp;zł</s>}
                <span>{zl(price)}&nbsp;zł</span>
              </>
            )}
          </button>
          {payErr && <div className="err" role="alert">{payErr}</div>}
          <div style={{ marginTop: 2 }}>
            <PayRow />
          </div>
          <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }} className="muted">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            Bezpieczne płatności
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pay/stripe.png" alt="Stripe" height={16} style={{ height: 16, width: "auto", display: "block" }} />
          </div>
        </section>
      </main>
    </div>
  )
}
