"use client"

/*
 * Meta po stronie przeglądarki:
 * – identyfikator kliknięcia w reklamę (fbclid → cookie _fbc) zapisujemy zawsze, bo serwer wysyła zdarzenia także bez zgody (polityka pkt 8a);
 * – piksel (fbq) działa tylko po zgodzie z banera – track() bez załadowanego piksela nic nie robi;
 * – ten sam identyfikator zdarzenia idzie do piksela i na serwer (deduplikacja w Meta).
 */

type Fbq = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown }

const getCookie = (n: string) => {
  const m = document.cookie.match(new RegExp(`(?:^|; )${n}=([^;]*)`))
  return m ? decodeURIComponent(m[1]) : ""
}

export function captureFbclid() {
  try {
    const id = new URL(window.location.href).searchParams.get("fbclid")
    if (!id) return
    const prev = getCookie("_fbc")
    if (prev.endsWith(`.${id}`)) return
    document.cookie = `_fbc=fb.1.${Date.now()}.${id}; path=/; max-age=${90 * 24 * 3600}; SameSite=Lax; Secure`
  } catch {
    /* ignore */
  }
}

/** Kod testowy z adresu (?test_event_code=TEST…) – pamiętany do końca wizyty. */
function testCode() {
  try {
    const q = new URL(window.location.href).searchParams.get("test_event_code")
    if (q && /^TEST[A-Za-z0-9]{2,20}$/.test(q)) sessionStorage.setItem("bs-meta-test", q)
    return sessionStorage.getItem("bs-meta-test") || undefined
  } catch {
    return undefined
  }
}

export function metaIds() {
  try {
    return { fbc: getCookie("_fbc") || undefined, fbp: getCookie("_fbp") || undefined, test: testCode() }
  } catch {
    return {}
  }
}

export const newEventId = (prefix: string) =>
  `${prefix}_${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random().toString(36).slice(2)}`}`

export function loadPixel(pixelId: string) {
  const w = window as unknown as { fbq?: Fbq; _fbq?: Fbq }
  if (!pixelId || w.fbq) return
  const f: Fbq = function (...args: unknown[]) {
    if (f.callMethod) f.callMethod(...args)
    else f.queue!.push(args)
  } as Fbq
  f.push = f
  f.loaded = true
  f.version = "2.0"
  f.queue = []
  w.fbq = f
  w._fbq = f
  const s = document.createElement("script")
  s.async = true
  s.src = "https://connect.facebook.net/en_US/fbevents.js"
  document.head.appendChild(s)
  f("init", pixelId)
  f("track", "PageView")
}

/** Zdarzenie w pikselu (tylko gdy załadowany po zgodzie). */
export function pixelTrack(name: string, id: string, custom?: Record<string, unknown>) {
  const fbq = (window as unknown as { fbq?: Fbq }).fbq
  if (fbq) fbq("track", name, custom ?? {}, { eventID: id })
}

/** Zdarzenie bez własnego żądania do API (np. start quizu): piksel + serwer. */
export function trackBoth(name: "ViewContent", custom?: Record<string, unknown>) {
  const id = newEventId(name.toLowerCase())
  pixelTrack(name, id, custom)
  try {
    fetch("/api/meta", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: name, eventId: id, url: window.location.href, custom, ...metaIds() }),
      keepalive: true,
    }).catch(() => null)
  } catch {
    /* ignore */
  }
}
