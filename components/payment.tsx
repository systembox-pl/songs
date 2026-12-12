"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { loadStripe, type StripeEmbeddedCheckout } from "@stripe/stripe-js"
import { zl } from "@/lib/catalog"
import { gaEvent, netPLN } from "@/lib/ga-client"
import { loadPayDraft, type PayDraft } from "@/lib/pay-client"
import { BackIcon } from "./ui"
import { NEW_PRICE, OLD_PRICE } from "./packages"

/* Płatność na naszej stronie: formularz Stripe (Embedded Checkout) w osobnym kroku.
 * Po opłaceniu Stripe sam przenosi na /dziekujemy?session_id=… (tam potwierdzenie z serwera). */
export function Payment() {
  const router = useRouter()
  const [draft, setDraft] = useState<PayDraft | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "error">("loading")
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const d = loadPayDraft()
    if (!d) {
      router.replace("/zamowienie")
      return
    }
    setDraft(d)
  }, [router])

  useEffect(() => {
    if (!draft || !box.current) return
    let checkout: StripeEmbeddedCheckout | null = null
    let cancelled = false
    ;(async () => {
      try {
        const stripe = await loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "", { locale: "pl" })
        if (!stripe || cancelled) throw new Error("stripe")
        checkout = await stripe.createEmbeddedCheckoutPage({ clientSecret: draft.clientSecret })
        if (cancelled) return checkout.destroy()
        checkout.mount(box.current as HTMLDivElement)
        setState("ready")
        gaEvent("add_payment_info", { currency: "PLN", value: netPLN(draft.price) })
      } catch {
        if (!cancelled) setState("error")
      }
    })()
    return () => {
      cancelled = true
      checkout?.destroy()
    }
  }, [draft])

  if (!draft) return <div className="page" />

  return (
    <div className="page">
      <div style={{ padding: "14px 24px 0", textAlign: "center" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </div>
      <main style={{ padding: "6px 16px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
        <Link href={draft.back} style={{ alignSelf: "flex-start", minHeight: 44, display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800, fontSize: 15, paddingLeft: 4 }}>
          <BackIcon />
          {draft.backLabel}
        </Link>

        <section className="card" style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <b style={{ fontSize: 16.5, display: "block", lineHeight: 1.25 }}>{draft.title}</b>
            {draft.sub && <span className="muted" style={{ fontSize: 14 }}>{draft.sub}</span>}
          </div>
          <span style={{ display: "inline-flex", alignItems: "baseline", gap: 6, whiteSpace: "nowrap", flex: "none" }}>
            {draft.compareAt && draft.compareAt > draft.price && <s style={{ color: OLD_PRICE, fontSize: 14, fontWeight: 700 }}>{zl(draft.compareAt)}&nbsp;zł</s>}
            <b style={{ color: NEW_PRICE, fontSize: 20, fontWeight: 800 }}>{zl(draft.price)}&nbsp;zł</b>
          </span>
        </section>

        <h1 className="h2" style={{ fontSize: 20, margin: "4px 4px 0" }}>Płatność</h1>
        {state === "loading" && <p className="note" role="status">Wczytujemy bezpieczny formularz płatności…</p>}
        {state === "error" && (
          <div className="card" role="alert" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, textAlign: "center" }}>
            <b>Nie udało się wczytać płatności</b>
            <span className="muted" style={{ fontSize: 15 }}>Sprawdź połączenie z internetem i spróbuj jeszcze raz. Twoje odpowiedzi są zapisane.</span>
            <Link className="btn" href={draft.back}>Wróć i spróbuj ponownie</Link>
          </div>
        )}
        {/* formularz Stripe: BLIK, Przelewy24, karta, Apple/Google Pay */}
        <div ref={box} style={{ minHeight: state === "ready" ? undefined : 0, borderRadius: 16, overflow: "hidden" }} />
        <p style={{ margin: 0, textAlign: "center", fontSize: 13 }} className="muted">
          Jednorazowa płatność, bez abonamentu. Płatność obsługuje Stripe – nie zapisujemy danych karty.
        </p>
      </main>
    </div>
  )
}
