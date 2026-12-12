"use client"

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next"

/**
 * Statystyki odwiedzin bez plików cookies (Vercel Web Analytics) – działają u każdego, także bez zgody w oknie cookies
 * (decyzja Jerzego 12.12: „ruch chociażby widzieć”). Nie zapisują nic w przeglądarce, nie identyfikują osoby.
 * Z adresu zostawiamy tylko parametry utm_* – linki klientów zawierają klucze (o, k, s, session_id), których nie wysyłamy.
 * Strony obsługi nie są mierzone.
 */
function clean(e: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const u = new URL(e.url)
    if (u.pathname.startsWith("/obsluga")) return null
    const keep = new URLSearchParams()
    u.searchParams.forEach((v, k) => {
      if (k.startsWith("utm_")) keep.set(k, v)
    })
    u.search = keep.toString()
    u.hash = ""
    if (u.pathname.startsWith("/piosenka/")) u.pathname = "/piosenka/[kod]"
    return { ...e, url: u.toString() }
  } catch {
    return null
  }
}

export function Traffic() {
  return <Analytics beforeSend={clean} />
}
