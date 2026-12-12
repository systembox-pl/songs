"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { ITEM_NAMES, getPackage, zl, type ItemKey, type PackageId } from "@/lib/catalog"
import { CONTACT_EMAIL } from "@/lib/content"
import type { Offer, OfferId } from "@/lib/offers"
import { EMPTY, loadAnswers, saveAnswers } from "@/lib/quiz"
import { metaIds, newEventId, pixelTrack } from "@/lib/meta-client"
import { gaEvent, netPLN } from "@/lib/ga-client"
import { EMBEDDED_PAY, goToPayment } from "@/lib/pay-client"
import { SECOND_KEY } from "./order"
import { InfoButton, NEW_PRICE, NoOrphan, OLD_PRICE, Popover, type InfoId } from "./packages"
import { productInfos } from "./product-info"
import { Footer } from "./ui"

type View = {
  order: string
  createdAt: string
  paidAt: string
  deliverBy: string
  package: PackageId
  basePackage: PackageId
  packageName: string
  packagePrice: number
  items: ItemKey[]
  kidM: string
  kidD: string
  fromD: string
  total: number
  txs: { id: string; type: string; offer: string; items: ItemKey[]; amount: number; paidAt: string }[]
  email: string
  emailSent: "sent" | "failed" | null
  songUrl: string
  photos: { needed: boolean; count: number; max: number }
  tales: { id: string; name: string; who: string; status: string }[]
  songs: { order: string; kid: string; amount: number; paidAt: string }[]
  isAdditionalSong: boolean
  initialSession: string
  offers: Offer[]
  singles: { key: ItemKey; price: number }[]
}
type Just = { id: string; order: string; type: string; offer: string; items: ItemKey[]; amount: number; value: number; upsell: boolean }
type State = { kind: "loading" | "pending" | "slow" | "failed" | "test" | "paid" | "legacy" | "unknown"; view?: View; key?: string; order?: string; retry?: string }

const OFFER_TITLE: Record<string, string> = {
  upgrade_gift: "Rozszerzenie do pakietu Wyjątkowy prezent",
  upgrade_premium: "Rozszerzenie do pakietu Magiczny prezent",
  first_tale: "Bajka audio",
  next_tale: "Kolejna bajka audio",
  addons: "Dodatki do piosenki",
}

const TX_LABEL: Record<string, string> = {
  initial_order: "Zamówienie",
  additional_song: "Kolejna piosenka",
  package_upgrade: "Rozszerzenie pakietu",
  additional_story: "Kolejna bajka",
  individual_addon: "Dodatki",
}

const dayWord = (iso: string) => {
  const f = (d: Date) => new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
  const target = f(new Date(iso))
  if (target === f(new Date())) return "dziś"
  if (target === f(new Date(Date.now() + 86400000))) return "jutra"
  return new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "long" }).format(new Date(iso))
}
const hhmm = (iso: string) => new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))
const dateTime = (iso: string) => new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))

const Ico = ({ d, size = 18 }: { d: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
    {d}
  </svg>
)
const I_MAIL = <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>
const I_NOTE = <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>
const I_CLOCK = <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>
const I_CAM = <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>

function PriceRow({ price, compareAt, size = 22 }: { price: number; compareAt?: number; size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 8, whiteSpace: "nowrap" }}>
      {compareAt && compareAt > price ? <s style={{ color: OLD_PRICE, fontSize: size - 6, fontWeight: 700 }}>{zl(compareAt)}&nbsp;zł</s> : null}
      <b style={{ color: NEW_PRICE, fontSize: size, fontWeight: 800 }}>{zl(price)}&nbsp;zł</b>
    </span>
  )
}

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={NEW_PRICE} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", marginTop: 4 }}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export function Thanks() {
  const params = useSearchParams()
  const router = useRouter()
  const [st, setSt] = useState<State>({ kind: "loading" })
  const [just, setJust] = useState<Just | null>(null)
  const [details, setDetails] = useState(false)
  const [busy, setBusy] = useState<string>("")
  const [err, setErr] = useState("")
  const lock = useRef(false)
  const viewed = useRef(false)

  const load = useCallback(async (qs: string, tries = 0): Promise<void> => {
    try {
      const r = await fetch(`/api/zamowienie?${qs}`, { cache: "no-store" })
      const d = await r.json().catch(() => ({}))
      if (d.state === "pending") {
        setSt({ kind: tries < 40 ? "pending" : "slow", order: d.order })
        if (tries < 40) setTimeout(() => load(qs, tries + 1), 3000)
        return
      }
      if (d.state === "failed") return setSt({ kind: "failed", order: d.order, retry: d.retry })
      if (d.state === "paid_legacy") return setSt({ kind: "legacy", order: d.order })
      if (d.state !== "paid") return setSt({ kind: "unknown" })
      setSt({ kind: "paid", view: d.view, key: d.key })
      if (d.just) setJust(d.just)
      // bezpieczny link zamiast id sesji Stripe (odświeżenie, zakładka)
      if (qs.startsWith("session_id")) window.history.replaceState(null, "", `/dziekujemy?o=${encodeURIComponent(d.view.order)}&k=${d.key}`)
    } catch {
      setSt({ kind: "unknown" })
    }
  }, [])

  useEffect(() => {
    const sid = params.get("session_id")
    const o = params.get("o")
    if (params.get("test") === "1") setSt({ kind: "test", order: params.get("order") ?? "" })
    else if (sid) load(`session_id=${encodeURIComponent(sid)}`)
    else if (o) load(`o=${encodeURIComponent(o)}&k=${encodeURIComponent(params.get("k") ?? "")}`)
    else setSt({ kind: "unknown" })
  }, [params, load])

  const v = st.view

  // analityka: wyświetlenie strony + zakup (raz na transakcję, ten sam identyfikator co serwer → deduplikacja z CAPI)
  useEffect(() => {
    if (!v || viewed.current) return
    viewed.current = true
    gaEvent("post_purchase_view", { order_id: v.order, original_package_id: v.basePackage, current_package_id: v.package })
    if (!just) return
    try {
      const k = `bs-px-${just.id}`
      if (localStorage.getItem(k)) return
      localStorage.setItem(k, "1")
    } catch {
      return
    }
    const purchaseType = just.type
    const contentId = just.upsell ? just.offer : v.basePackage
    gaEvent("purchase", { transaction_id: just.order, currency: "PLN", value: just.value, purchase_type: purchaseType, order_id: v.order, original_package_id: v.basePackage, current_package_id: v.package, items: [{ item_id: contentId, quantity: 1, price: just.value }] })
    pixelTrack("Purchase", `purchase_${just.id}`, { value: just.value, currency: "PLN", content_ids: [contentId], content_type: "product", content_category: just.upsell ? "upsell" : purchaseType })
    if (just.upsell) {
      gaEvent("upsell_purchase_completed", { order_id: v.order, transaction_id: just.order, offer_id: just.offer, purchase_type: purchaseType, value: just.value, currency: "PLN" })
      if (purchaseType === "package_upgrade") gaEvent("package_upgrade_completed", { order_id: v.order, original_package_id: v.basePackage, current_package_id: v.package, value: just.value, currency: "PLN" })
    }
  }, [v, just])

  const buy = async (offer: OfferId, extra: { addons?: ItemKey[]; tale?: Record<string, string> } = {}, price?: number) => {
    if (!v || !st.key || lock.current) return
    lock.current = true
    setBusy(offer)
    setErr("")
    const eventId = newEventId("upsell")
    try {
      const res = await fetch("/api/upsell", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ o: v.order, k: st.key, offer, embedded: EMBEDDED_PAY, ...extra, eventId, url: window.location.href, ...metaIds() }) })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || (!d.url && !d.clientSecret)) throw new Error(d.error)
      const value = netPLN(d.price ?? price ?? 0)
      gaEvent("upsell_checkout_started", { order_id: v.order, offer_id: offer, original_package_id: v.basePackage, current_package_id: v.package, value, currency: "PLN" })
      pixelTrack("InitiateCheckout", eventId, { value, currency: "PLN", content_ids: [offer], content_type: "product", content_category: "upsell", num_items: 1 })
      const title = OFFER_TITLE[offer] ?? "Dodatek do zamówienia"
      const sub = offer === "next_tale" && extra.tale?.name ? `${extra.tale.name} w roli głównej` : [v.kidD ? `Dla ${v.kidD}` : "", `zamówienie ${v.order}`].filter(Boolean).join(" · ")
      const back = `/dziekujemy?o=${encodeURIComponent(v.order)}&k=${st.key}`
      if (goToPayment({ clientSecret: d.clientSecret, title, sub, price: d.price ?? price ?? 0, back, backLabel: "Wróć do zamówienia" }, (u) => router.push(u))) {
        setBusy("")
        lock.current = false
        return
      }
      window.location.href = d.url
    } catch (e) {
      const code = (e as Error).message
      setErr(code === "unavailable" ? "Ta oferta nie jest już dostępna dla Twojego zamówienia – odśwież stronę." : "Nie udało się otworzyć płatności. Spróbuj jeszcze raz za chwilę.")
      setBusy("")
      lock.current = false
    }
  }

  const clicked = (offer: string) => v && gaEvent("upsell_offer_clicked", { order_id: v.order, offer_id: offer, original_package_id: v.basePackage, current_package_id: v.package })

  const nextSong = (same: boolean) => {
    if (!v) return
    gaEvent("additional_song_created", { order_id: v.order, same_child: same })
    const prev = loadAnswers()
    const contact = { buyer: prev.buyer, email: prev.email, phone: prev.phone, terms: prev.terms, remind: prev.remind }
    // ten sam: poprzednie odpowiedzi do sprawdzenia w formularzu; inne dziecko: czysty formularz (zostają dane kontaktowe)
    if (same && prev.kids[0]?.name) saveAnswers({ ...prev })
    else saveAnswers({ ...EMPTY, kids: [{ name: "", sex: "", age: "" }], ...contact, from: prev.from, fromOther: prev.fromOther, callMe: prev.callMe })
    try {
      sessionStorage.setItem(SECOND_KEY, v.initialSession)
      localStorage.setItem(SECOND_KEY, v.initialSession)
      sessionStorage.removeItem("bs-pkg")
    } catch {
      /* ignore */
    }
    router.push("/stworz?krok=1")
  }

  if (st.kind === "loading") return <div className="page" />

  return (
    <div className="page">
      <header style={{ padding: "14px 24px 4px", textAlign: "center" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </header>
      <main style={{ padding: "8px 20px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
        {st.kind === "pending" && (
          <section className="card" role="status" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
            <b style={{ fontSize: 18 }}>Czekamy na potwierdzenie płatności…</b>
            <span className="muted" style={{ fontSize: 15 }}>To zwykle kilka sekund (przy BLIK-u i przelewie – czasem dłużej). Strona odświeży się sama.</span>
            {st.order && <span className="muted" style={{ fontSize: 14 }}>Nr zamówienia: {st.order}</span>}
          </section>
        )}
        {st.kind === "slow" && (
          <section className="card" role="status" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
            <b style={{ fontSize: 18 }}>Płatność jeszcze się przetwarza</b>
            <span className="muted" style={{ fontSize: 15 }}>Gdy bank ją potwierdzi, wyślemy e-mail z potwierdzeniem i linkiem do zamówienia. Nie musisz płacić ponownie.</span>
            {st.order && <span className="muted" style={{ fontSize: 14 }}>Nr zamówienia: {st.order}</span>}
          </section>
        )}
        {st.kind === "failed" && (
          <section className="card" role="alert" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
            <b style={{ fontSize: 18 }}>Płatność nie doszła do skutku</b>
            <span className="muted" style={{ fontSize: 15 }}>Nic nie zostało pobrane{st.order ? ` (zamówienie ${st.order})` : ""}. Możesz spróbować jeszcze raz – Twoje odpowiedzi są zapisane.</span>
            <Link className="btn" href={st.retry || "/zamowienie"}>Spróbuj ponownie</Link>
          </section>
        )}
        {st.kind === "test" && (
          <section className="card" role="status" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
            <b style={{ fontSize: 18 }}>Tryb testowy – zamówienie bez płatności</b>
            <span className="muted" style={{ fontSize: 15 }}>Brak klucza Stripe w tym środowisku{st.order ? ` · ${st.order}` : ""}. Strona pozakupowa pojawia się po prawdziwej (lub testowej Stripe) płatności.</span>
          </section>
        )}
        {(st.kind === "unknown" || st.kind === "legacy") && (
          <section className="card" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
            <b style={{ fontSize: 18 }}>{st.kind === "legacy" ? "Dziękujemy za zamówienie!" : "Nie znaleźliśmy zamówienia"}</b>
            <span className="muted" style={{ fontSize: 15 }}>
              {st.kind === "legacy" ? "Płatność jest potwierdzona. Szczegóły wysłaliśmy e-mailem." : "Otwórz link z e-maila z potwierdzeniem zamówienia."} Pytania? <a className="link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </span>
          </section>
        )}

        {st.kind === "paid" && v && (
          <>
            {just?.upsell && (
              <div role="status" style={{ padding: "10px 14px", borderRadius: 14, background: "#e6f6ef", color: "#1d5c3c", fontWeight: 800, fontSize: 15, textAlign: "center" }}>
                {just.type === "package_upgrade" ? "Twój prezent został rozszerzony! ❤️" : just.type === "additional_story" ? "Dziękujemy! Kolejna bajka została dodana do zamówienia. ❤️" : "Dziękujemy! Dodatkowy produkt został dodany do Twojego zamówienia. ❤️"}
              </div>
            )}

            {/* Potwierdzenie */}
            <section id="zamowienie" className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: "50%", background: "#e6f6ef", color: NEW_PRICE, display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                  <Ico d={<path d="M5 12.5l4.5 4.5L19 7.5" />} size={17} />
                </span>
                <h1 className="h2" style={{ fontSize: 24 }}>Dziękujemy za zamówienie!</h1>
              </div>
              <p style={{ margin: 0, fontSize: 16 }}>
                Już wkrótce {v.kidM ? <b>{v.kidM}</b> : "Twoje dziecko"} {/ i |, /.test(v.kidM) ? "usłyszą" : "usłyszy"} swoją wyjątkową piosenkę. ❤️
              </p>
              <div style={{ fontSize: 14, fontWeight: 800, color: NEW_PRICE }}>Płatność zakończona pomyślnie.</div>
              <div style={{ marginTop: 4, padding: "10px 12px", borderRadius: 14, background: "var(--bg)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                  <b style={{ fontSize: 16.5 }}>{v.packageName}</b>
                  <b style={{ fontSize: 16.5, whiteSpace: "nowrap" }}>{zl(v.total)}&nbsp;zł</b>
                </div>
                {(v.kidD || v.fromD) && <div style={{ fontSize: 14.5 }} className="muted">{[v.kidD ? `Dla ${v.kidD}` : "", v.fromD ? `od ${v.fromD}` : ""].filter(Boolean).join(" ")}</div>}
                <button onClick={() => setDetails(!details)} aria-expanded={details} aria-controls="szczegoly" className="text-btn" style={{ fontSize: 14.5, minHeight: 36, color: "var(--link)" }}>
                  Szczegóły zamówienia {details ? "⌃" : "⌄"}
                </button>
                {details && (
                  <div id="szczegoly" style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14.5, paddingBottom: 4 }}>
                    <div className="muted">Nr zamówienia: <b style={{ color: "var(--ink)" }}>{v.order}</b> · {dateTime(v.createdAt)}</div>
                    <div>
                      <b>Pakiet {v.packageName}</b>
                      <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                        {v.items.map((k) => (
                          <li key={k}>
                            {ITEM_NAMES[k]}
                            {k === "song" && <span className="muted"> – {v.songUrl ? <Link className="link" href={v.songUrl}>gotowa, posłuchaj</Link> : "w przygotowaniu"}</span>}
                            {k === "video" && <span className="muted"> – {v.photos.count ? `zdjęcia: ${v.photos.count} z ${v.photos.max}` : "czeka na zdjęcia"}</span>}
                            {k === "tale" && <span className="muted"> – w przygotowaniu (do 3 dni roboczych)</span>}
                          </li>
                        ))}
                        {v.tales.map((t) => (
                          <li key={t.id}>Kolejna bajka – {t.name} w roli głównej <span className="muted">– {t.status}</span></li>
                        ))}
                      </ul>
                    </div>
                    {v.songs.length > 0 && (
                      <div>
                        <b>Kolejne piosenki</b>
                        <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                          {v.songs.map((x) => <li key={x.order}>{x.kid || "Piosenka"} – {x.order} ({zl(x.amount)} zł)</li>)}
                        </ul>
                      </div>
                    )}
                    <div>
                      <b>Płatności</b>
                      <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                        {v.txs.map((t) => (
                          <li key={t.id}>{TX_LABEL[t.type] ?? t.type}: {zl(t.amount)} zł <span className="muted">· {dateTime(t.paidAt)}</span></li>
                        ))}
                      </ul>
                      <div style={{ marginTop: 4 }}>Razem opłacono: <b>{zl(v.total)} zł</b></div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Co teraz? */}
            <section aria-labelledby="co-teraz" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h2 id="co-teraz" className="h2" style={{ fontSize: 20 }}>Co teraz?</h2>
              <Step icon={I_MAIL} title="Potwierdzenie zamówienia">
                {v.emailSent === "sent" ? <>Wysłaliśmy je na {v.email}. Sprawdź skrzynkę (także Oferty i Spam).</> : v.emailSent === "failed" ? <>Nie udało się wysłać e-maila na {v.email} – napisz do nas: {CONTACT_EMAIL}.</> : <>Sprawdź swoją skrzynkę e-mail – potwierdzenie przyjdzie za chwilę.</>}
              </Step>
              <Step icon={I_NOTE} title={v.songUrl ? "Piosenka jest gotowa!" : `Tworzymy piosenkę${v.kidD ? ` dla ${v.kidD}` : ""}`}>
                {v.songUrl ? <Link className="link u" href={v.songUrl}>Posłuchaj i pobierz</Link> : "Na podstawie Twojej personalizacji."}
              </Step>
              {!v.songUrl && (
                <Step icon={I_CLOCK} title={`Piosenka gotowa do ${dayWord(v.deliverBy)}, do godz. ${hhmm(v.deliverBy)}`}>
                  Wyślemy ją bezpośrednio na Twój e-mail{v.items.some((k) => ["version2", "poster", "card", "lyrics"].includes(k)) ? " – razem z drugą wersją, plakatem, kartą i tekstem do druku" : ""}.
                  {(v.items.includes("tale") || v.items.includes("video")) && <> {v.items.includes("tale") && v.items.includes("video") ? "Bajkę i teledysk wyślemy osobno" : v.items.includes("tale") ? "Bajkę wyślemy osobno" : "Teledysk wyślemy osobno"} (do 3 dni roboczych{v.items.includes("video") ? " od dodania zdjęć" : ""}).</>}
                </Step>
              )}
            </section>

            {/* Zdjęcia do teledysku */}
            {v.photos.needed && (
              <section className="card" style={{ padding: 16, display: "flex", gap: 12, alignItems: "flex-start", border: "2px solid var(--yellow)" }}>
                <span style={{ color: "var(--ink)", marginTop: 2 }}><Ico d={I_CAM} size={22} /></span>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                  <b style={{ fontSize: 17 }}>{v.photos.count ? `Zdjęcia do teledysku: ${v.photos.count} z ${v.photos.max}` : "Uzupełnij zdjęcia do teledysku"}</b>
                  <span style={{ fontSize: 14.5 }} className="muted">Wybierz ulubione zdjęcia dziecka, a my połączymy je z wyjątkową piosenką.</span>
                  <Link href={`/zdjecia?o=${encodeURIComponent(v.order)}&k=${st.key}`} className="btn" style={{ minHeight: 48, fontSize: 16.5, borderRadius: 14 }}>
                    {v.photos.count ? "Zmień lub dodaj zdjęcia" : "Dodaj zdjęcia"}
                  </Link>
                  {!v.photos.count && <span style={{ fontSize: 13.5, textAlign: "center" }} className="muted">Możesz również zrobić to później.</span>}
                </div>
              </section>
            )}

            {v.offers.length > 0 && (
              <>
                <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "8px 0 0", width: "100%" }} />
                <Offers v={v} busy={busy} buy={buy} clicked={clicked} nextSong={nextSong} />
              </>
            )}
            {err && <div className="err" role="alert">{err}</div>}

            <a href="#zamowienie" onClick={() => setDetails(true)} className="link" style={{ alignSelf: "center", textAlign: "center", fontSize: 15, minHeight: 44, display: "inline-flex", alignItems: "center" }}>
              Nie, dziękuję. Przejdź do mojego zamówienia.
            </a>
          </>
        )}
      </main>
      <Footer compact />
    </div>
  )
}

function Step({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      <span style={{ width: 34, height: 34, borderRadius: "50%", background: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
        <Ico d={icon} />
      </span>
      <div style={{ lineHeight: 1.35 }}>
        <b style={{ fontSize: 15.5 }}>{title}</b>
        <div style={{ fontSize: 14 }} className="muted">{children}</div>
      </div>
    </div>
  )
}

/* ── Oferty pozakupowe ─────────────────────────────────────────── */

function Offers({ v, busy, buy, clicked, nextSong }: { v: View; busy: string; buy: (o: OfferId, extra?: { addons?: ItemKey[]; tale?: Record<string, string> }, price?: number) => void; clicked: (o: string) => void; nextSong: (same: boolean) => void }) {
  const find = (id: OfferId) => v.offers.find((o) => o.id === id)
  const gift = find("upgrade_gift")
  const premium = find("upgrade_premium")
  const firstTale = find("first_tale")
  const nextTale = find("next_tale")
  const song = find("next_song")
  const [premiumOpen, setPremiumOpen] = useState(false)
  const [songOpen, setSongOpen] = useState(false)
  const [taleOpen, setTaleOpen] = useState(false)
  const infos = productInfos(v.kidM || undefined)
  const kid = v.kidM || "Twoje dziecko"

  // kolejność wg pakietu: basic – rozszerzenie, piosenka, bajka, dodatki; gift – bajka (30 zł), piosenka; premium – piosenka, kolejna bajka
  const cards: ReactNode[] = []
  if (gift)
    cards.push(
      <OfferCard key="gift" id="upgrade_gift" order={v.order} img="/img/oferta-pakiet.webp" alt="Telefon z teledyskiem, plakat, karta z kodem QR i wydruk tekstu piosenki" title="Zamień piosenkę w wyjątkowy prezent"
        text="Rozszerz swoje zamówienie o kompletny zestaw muzycznych pamiątek i podaruj jeszcze więcej niezapomnianych chwil."
        list={gift.adds.map((k) => ITEM_NAMES[k])} infos={infos} listKeys={gift.adds} price={gift.price} compareAt={gift.compareAt}
        cta={`Rozszerzam mój prezent za ${zl(gift.price)} zł`} help="Dopłacasz tylko różnicę w cenie pakietów." busy={busy === "upgrade_gift"} onClick={() => { clicked("upgrade_gift"); buy("upgrade_gift", {}, gift.price) }}>
        {premium && (
          <div style={{ marginTop: 2 }}>
            <button className="text-btn u" style={{ fontSize: 14.5, minHeight: 36 }} aria-expanded={premiumOpen} onClick={() => { setPremiumOpen(!premiumOpen); if (!premiumOpen) clicked("upgrade_premium") }}>
              {premiumOpen ? "Ukryj pakiet z bajką" : `Albo od razu z bajką audio – pakiet ${getPackage("premium").name}`}
            </button>
            {premiumOpen && (
              <div style={{ marginTop: 6, padding: 12, borderRadius: 14, background: "var(--bg)", display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontSize: 14.5 }}>Wszystko powyżej + <b>personalizowana bajka audio</b> ({kid} w roli głównej, 3–5 minut).</span>
                <PriceRow price={premium.price} compareAt={premium.compareAt} size={20} />
                <button className="btn" style={{ minHeight: 50, fontSize: 16.5 }} disabled={!!busy} onClick={() => buy("upgrade_premium", {}, premium.price)}>
                  {busy === "upgrade_premium" ? "Otwieram płatność…" : `Rozszerzam do pakietu ${getPackage("premium").name} za ${zl(premium.price)} zł`}
                </button>
              </div>
            )}
          </div>
        )}
      </OfferCard>,
    )
  const taleCard = (o: Offer, id: OfferId, cta: string, help?: string) => (
    <OfferCard key="tale" id={id} order={v.order} img="/img/oferta-bajka.webp" alt="Ilustracja bajki: dziecko-bohater w magicznym lesie, obok słuchawki" title="A gdyby Twoje dziecko zostało bohaterem własnej bajki?"
      text="Podaruj dziecku wyjątkową opowieść audio, w której przeżyje swoją własną magiczną przygodę. Idealną do wspólnego słuchania przed snem."
      list={[`${kid} w roli głównej`, "Unikatowa, spersonalizowana historia", "Gotowa bajka audio do pobrania"]} price={o.price} compareAt={o.compareAt}
      cta={cta} help={help} busy={busy === id} onClick={() => { clicked(id); buy(id, {}, o.price) }} />
  )
  if (v.package === "gift" && premium) cards.push(taleCard(premium, "upgrade_premium", `Dodaj magiczną bajkę za ${zl(premium.price)} zł`, `Rozszerzysz swoje zamówienie do pakietu ${getPackage("premium").name}.`))
  if (song)
    cards.push(
      <OfferCard key="song" id="next_song" order={v.order} img="/img/oferta-piosenka.webp" alt="Rodzeństwo słucha swoich piosenek w słuchawkach" title="Niech każde dziecko ma swoją piosenkę!"
        text="Masz drugie dziecko, wnuki lub chrześniaka? Podaruj im ich własną piosenkę, pełną osobistych słów i wyjątkowych wspomnień."
        price={song.price} compareAt={song.compareAt} cta={`Stwórz kolejną piosenkę za ${zl(song.price)} zł`} help="Nowa piosenka · Nowa historia · Osobna personalizacja" busy={false}
        onClick={() => { clicked("next_song"); setSongOpen(!songOpen) }} expanded={songOpen}>
        {songOpen && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
            <button className="btn-outline" onClick={() => nextSong(false)}>Dla innego dziecka</button>
            <button className="btn-outline" onClick={() => nextSong(true)}>Dla {v.kidM || "tego samego dziecka"} – nowa piosenka</button>
            <span style={{ fontSize: 13, textAlign: "center" }} className="muted">Wypełnisz krótki formularz (dla tego samego dziecka – z poprzednimi odpowiedziami do sprawdzenia). Cena {zl(song.price)} zł zostaje do końca.</span>
          </div>
        )}
      </OfferCard>,
    )
  if (firstTale) cards.push(taleCard(firstTale, "first_tale", `Stwórz magiczną bajkę za ${zl(firstTale.price)} zł`))
  if (nextTale)
    cards.push(
      <OfferCard key="next-tale" id="next_tale" order={v.order} img="/img/oferta-bajka.webp" alt="Ilustracja bajki: dziecko-bohater w magicznym lesie, obok słuchawki" title="Jedna bajka to dopiero początek przygody!"
        text="Podaruj dziecku kolejną magiczną historię lub stwórz wyjątkową bajkę dla innego dziecka. Każda opowieść to zupełnie nowa przygoda."
        list={["Kolejna, zupełnie nowa historia", "Wybrane dziecko w roli głównej", "Spersonalizowana bajka audio do pobrania"]} price={nextTale.price} compareAt={nextTale.compareAt}
        cta={`Stwórz kolejną bajkę za ${zl(nextTale.price)} zł`} busy={false} onClick={() => { clicked("next_tale"); setTaleOpen(!taleOpen) }} expanded={taleOpen}>
        {taleOpen && <TaleForm kid={v.kidM} price={nextTale.price} busy={busy === "next_tale"} onSubmit={(tale) => buy("next_tale", { tale }, nextTale.price)} />}
      </OfferCard>,
    )

  return (
    <section aria-labelledby="niespodzianka" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h2 id="niespodzianka" className="h2" style={{ fontSize: 22 }}>Mała niespodzianka dla Ciebie ❤️</h2>
        <p style={{ margin: "4px 0 0", fontSize: 15 }} className="muted">Skoro tworzysz tak wyjątkowy prezent, mamy dla Ciebie jeszcze kilka niezwykłych propozycji w specjalnych cenach.</p>
      </div>
      {cards}
      {v.singles.length > 0 && <Singles v={v} busy={busy === "addons"} disabled={!!busy} buy={buy} gift={gift} />}
    </section>
  )
}

function OfferCard({ id, order, img, alt, title, text, list, listKeys, infos, price, compareAt, cta, help, busy, onClick, expanded, children }: {
  id: string; order: string; img: string; alt: string; title: string; text: string; list?: string[]; listKeys?: ItemKey[]; infos?: Record<InfoId, import("./packages").Info>; price: number; compareAt?: number; cta: string; help?: string; busy: boolean; onClick: () => void; expanded?: boolean; children?: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<{ id: InfoId; el: HTMLButtonElement } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        gaEvent("upsell_offer_view", { order_id: order, offer_id: id, value: netPLN(price), currency: "PLN" })
        io.disconnect()
      }
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [id, order, price])
  return (
    <article ref={ref} className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt={alt} width={800} height={450} loading="lazy" style={{ width: "100%", height: "auto", aspectRatio: "16 / 9", objectFit: "cover", display: "block", background: "var(--cream)" }} />
      <div style={{ padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
        <h3 className="head" style={{ margin: 0, fontSize: 20, lineHeight: 1.2 }}>{title}</h3>
        <p style={{ margin: 0, fontSize: 15 }} className="muted">{text}</p>
        {list && list.length > 0 && (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 5 }}>
            {list.map((t, i) => {
              const k = listKeys?.[i]
              const info = k && infos && k in infos ? (k as InfoId) : null
              return (
                <li key={t} style={{ display: "flex", gap: 7, fontSize: 14.5, lineHeight: 1.35 }}>
                  <Check />
                  <span>
                    <NoOrphan text={t}>{info && infos && <InfoButton id={info} label={infos[info].title} open={open?.id === info} onToggle={(x, el) => setOpen((o) => (o?.id === x ? null : (gaEvent("package_info_opened", { product_info_id: x, offer_id: id }), { id: x, el })))} />}</NoOrphan>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        {open && infos && <Popover info={infos[open.id]} anchor={open.el} onClose={() => setOpen(null)} />}
        <div style={{ marginTop: 2 }}><PriceRow price={price} compareAt={compareAt} /></div>
        <button className="btn" style={{ minHeight: 54, fontSize: "clamp(14px, 4.4vw, 17.5px)", whiteSpace: "nowrap", padding: "0 10px" }} disabled={busy} aria-expanded={expanded} onClick={onClick}>
          {busy ? "Otwieram płatność…" : cta}
        </button>
        {help && <span style={{ fontSize: 13.5, textAlign: "center" }} className="muted">{help}</span>}
        {children}
      </div>
    </article>
  )
}

function TaleForm({ kid, price, busy, onSubmit }: { kid: string; price: number; busy: boolean; onSubmit: (t: Record<string, string>) => void }) {
  const [who, setWho] = useState<"same" | "other">(kid ? "same" : "other")
  const [name, setName] = useState("")
  const [sex, setSex] = useState("")
  const [age, setAge] = useState("")
  const [theme, setTheme] = useState("")
  const [e, setE] = useState("")
  const submit = () => {
    if (who === "other" && !name.trim()) return setE("Wpisz imię dziecka.")
    setE("")
    gaEvent("additional_story_created", { same_child: who === "same" })
    onSubmit({ who, name: who === "same" ? kid : name.trim(), sex, age, theme: theme.trim() })
  }
  return (
    <div style={{ marginTop: 4, padding: 12, borderRadius: 14, background: "var(--bg)", display: "flex", flexDirection: "column", gap: 10 }}>
      <fieldset style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <legend style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>Dla kogo jest bajka?</legend>
        {kid && (
          <label className="check"><input type="radio" name="tale-who" checked={who === "same"} onChange={() => setWho("same")} /> <span>Kolejna przygoda – {kid}</span></label>
        )}
        <label className="check"><input type="radio" name="tale-who" checked={who === "other"} onChange={() => setWho("other")} /> <span>Inne dziecko (rodzeństwo, wnuk, chrześniak…)</span></label>
      </fieldset>
      {who === "other" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label className="field">Imię dziecka<input className="input" value={name} onChange={(x) => setName(x.target.value)} maxLength={60} autoComplete="off" /></label>
          <div style={{ display: "flex", gap: 8 }}>
            <label className="field" style={{ flex: 1 }}>Płeć
              <select className="input" value={sex} onChange={(x) => setSex(x.target.value)}><option value="">–</option><option>Dziewczynka</option><option>Chłopiec</option></select>
            </label>
            <label className="field" style={{ flex: 1 }}>Wiek<input className="input" value={age} onChange={(x) => setAge(x.target.value.replace(/[^0-9]/g, "").slice(0, 2))} inputMode="numeric" /></label>
          </div>
        </div>
      )}
      <label className="field">O czym ma być przygoda? <span className="hint">(opcjonalnie – np. kosmos, dinozaury, morze)</span>
        <textarea className="input" rows={2} value={theme} onChange={(x) => setTheme(x.target.value)} maxLength={300} />
      </label>
      {e && <div className="err" role="alert">{e}</div>}
      <button className="btn" style={{ minHeight: 52, fontSize: 17 }} disabled={busy} onClick={submit}>{busy ? "Otwieram płatność…" : `Przejdź do płatności – ${zl(price)} zł`}</button>
    </div>
  )
}

function Singles({ v, busy, disabled, buy, gift }: { v: View; busy: boolean; disabled: boolean; buy: (o: OfferId, extra?: { addons?: ItemKey[] }, price?: number) => void; gift?: Offer }) {
  const [picked, setPicked] = useState<ItemKey[]>([])
  const [open, setOpen] = useState<{ id: InfoId; el: HTMLButtonElement } | null>(null)
  const infos = productInfos(v.kidM || undefined)
  const sum = picked.reduce((s, k) => s + (v.singles.find((x) => x.key === k)?.price ?? 0), 0)
  const better = gift && picked.length > 0 && sum >= gift.price
  return (
    <section className="card" aria-labelledby="uzupelnij" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
      <h3 id="uzupelnij" className="head" style={{ margin: 0, fontSize: 19 }}>Uzupełnij swój prezent</h3>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        {v.singles.map(({ key, price }) => {
          const info = key in infos ? (key as InfoId) : null
          return (
            <li key={key}>
              <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44 }}>
                <input type="checkbox" checked={picked.includes(key)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, key] : p.filter((x) => x !== key)))} style={{ width: 22, height: 22, margin: 0, flex: "none", accentColor: "var(--sel)" }} />
                <span style={{ flex: 1, fontSize: 15 }}>
                  <NoOrphan text={ITEM_NAMES[key]}>{info && <InfoButton id={info} label={infos[info].title} open={open?.id === info} onToggle={(x, el) => setOpen((o) => (o?.id === x ? null : { id: x, el }))} />}</NoOrphan>
                </span>
                <b style={{ color: NEW_PRICE, whiteSpace: "nowrap" }}>{zl(price)}&nbsp;zł</b>
              </label>
            </li>
          )
        })}
      </ul>
      {open && <Popover info={infos[open.id]} anchor={open.el} onClose={() => setOpen(null)} />}
      {better && gift && (
        <div style={{ padding: "10px 12px", borderRadius: 12, background: "#fffaf0", border: "1.5px solid var(--yellow)", fontSize: 14.5, display: "flex", flexDirection: "column", gap: 6 }}>
          <span>Za tę samą lub niższą kwotę możesz otrzymać cały pakiet <b>{getPackage("gift").name}</b> ({zl(gift.price)} zł).</span>
          <button className="btn-outline" style={{ minHeight: 44 }} disabled={disabled} onClick={() => buy("upgrade_gift", {}, gift.price)}>Wybieram cały pakiet za {zl(gift.price)} zł</button>
        </div>
      )}
      <button className="btn" style={{ minHeight: 52, fontSize: 17 }} disabled={!picked.length || disabled} onClick={() => buy("addons", { addons: picked }, sum)}>
        {busy ? "Otwieram płatność…" : picked.length ? `Dokup wybrane dodatki za ${zl(sum)} zł` : "Zaznacz dodatki"}
      </button>
    </section>
  )
}
