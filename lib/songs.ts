import "server-only"
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { del, get, list, put } from "@vercel/blob"

/*
 * Strona gotowej piosenki: /piosenka/[kod] (regulamin § 7 ust. 8 – unikalny link, min. 12 mies.).
 * Pliki w prywatnym Vercel Blob: piosenki/<kod>/piosenka.mp3 + piosenki/<kod>/meta.json;
 * piosenki/zamowienia/<nr>.json → kod (ponowne wgranie dla tego samego zamówienia podmienia piosenkę pod tym samym linkiem).
 * Wgrywa obsługa przez /obsluga/piosenka?o=<nr>&k=<klucz> – link z powiadomienia „opłacone” na Telegramie.
 */

export type SongMeta = {
  code: string
  order: string
  forD: string // „Oli”, „Oli i Antka”
  fromD: string // „Mamy”
  lyrics: string
  created: string
  updated: string
}

export const SONG_MAX_BYTES = 4 * 1024 * 1024 // limit treści żądania funkcji Vercel ≈ 4,5 MB
const ORDER_RE = /^B[SD]-[A-Z0-9]{5,16}$/
export const CODE_RE = /^[a-z0-9]{12}$/

const secret = () => process.env.BLOB_READ_WRITE_TOKEN ?? process.env.STRIPE_WEBHOOK_SECRET ?? ""

/** Klucz obsługi do wgrania piosenki dla zamówienia (link z Telegrama). */
export const songKey = (order: string) => createHmac("sha256", secret()).update(`piosenka:${order}`).digest("hex").slice(0, 32)

export function songKeyOk(order: string | null, key: string | null) {
  if (!order || !key || !secret() || !ORDER_RE.test(order)) return false
  const a = Buffer.from(songKey(order))
  const b = Buffer.from(key)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const uploadUrl = (origin: string, order: string) => `${origin}/obsluga/piosenka?o=${encodeURIComponent(order)}&k=${songKey(order)}`

const newCode = () => {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789"
  return Array.from(randomBytes(12), (b) => abc[b % abc.length]).join("")
}

async function readJson<T>(path: string): Promise<T | null> {
  try {
    const r = await get(path, { access: "private", useCache: false })
    if (!r || r.statusCode !== 200 || !r.stream) return null
    return JSON.parse(await new Response(r.stream).text()) as T
  } catch {
    return null
  }
}

const putJson = (path: string, data: unknown) =>
  put(path, JSON.stringify(data), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true })

export const getMeta = (code: string) => (CODE_RE.test(code) ? readJson<SongMeta>(`piosenki/${code}/meta.json`) : Promise.resolve(null))

export async function codeForOrder(order: string) {
  const r = await readJson<{ code: string }>(`piosenki/zamowienia/${order}.json`)
  return r?.code && CODE_RE.test(r.code) ? r.code : null
}

/** Kod strony dla zamówienia – istniejący albo nowy (dodatki można wgrać przed piosenką). */
export async function ensureCode(order: string) {
  const existing = await codeForOrder(order)
  if (existing) return existing
  const code = newCode()
  await putJson(`piosenki/zamowienia/${order}.json`, { code })
  return code
}

export async function saveSong(o: { order: string; forD: string; fromD: string; lyrics: string; mp3: ArrayBuffer }): Promise<SongMeta> {
  const now = new Date().toISOString()
  const code = await ensureCode(o.order)
  const prev = await getMeta(code)
  await put(`piosenki/${code}/piosenka.mp3`, Buffer.from(o.mp3), { access: "private", contentType: "audio/mpeg", addRandomSuffix: false, allowOverwrite: true })
  const meta: SongMeta = { code, order: o.order, forD: o.forD, fromD: o.fromD, lyrics: o.lyrics, created: prev?.created ?? now, updated: now }
  await putJson(`piosenki/${code}/meta.json`, meta)
  return meta
}

export async function saveMeta(meta: SongMeta) {
  await putJson(`piosenki/${meta.code}/meta.json`, meta)
  return meta
}

export async function readSongFile(code: string): Promise<Buffer | null> {
  if (!CODE_RE.test(code)) return null
  try {
    const r = await get(`piosenki/${code}/piosenka.mp3`, { access: "private" })
    if (!r || r.statusCode !== 200 || !r.stream) return null
    return Buffer.from(await new Response(r.stream).arrayBuffer())
  } catch {
    return null
  }
}

/** Tekst do wyświetlenia: bez znaczników typu [Refren], [Intro – …]. Zwraca zwrotki (bloki linijek). */
export function lyricBlocks(lyrics: string): { label: string; lines: string[] }[] {
  const out: { label: string; lines: string[] }[] = []
  let cur: { label: string; lines: string[] } | null = null
  for (const raw of lyrics.split(/\r?\n/)) {
    const line = raw.trim()
    const tag = line.match(/^\[(.+)\]$/)
    if (tag) {
      const t = tag[1].toLowerCase()
      cur = { label: t.startsWith("refren") ? "Refren" : "", lines: [] }
      if (!/intro|outro|instrument/.test(t)) out.push(cur)
      else cur = null
      continue
    }
    if (!line) continue
    if (!cur) {
      cur = { label: "", lines: [] }
      out.push(cur)
    }
    cur.lines.push(line)
  }
  return out.filter((b) => b.lines.length)
}

/* ── Dodatki z pakietów (12.12.2026): druga wersja, plakat, karta QR, tekst do druku ── */
export type ExtraKind = "version2" | "poster" | "card" | "lyrics"
export const EXTRAS: Record<ExtraKind, { label: string; exts: string[]; file: string }> = {
  version2: { label: "Druga wersja muzyczna", exts: ["mp3"], file: "Piosenka-druga-wersja" },
  poster: { label: "Plakat piosenki", exts: ["pdf", "png", "jpg"], file: "Plakat" },
  card: { label: "Karta prezentowa z kodem QR", exts: ["pdf", "png", "jpg"], file: "Karta-prezentowa" },
  lyrics: { label: "Tekst piosenki do druku", exts: ["pdf", "png", "jpg"], file: "Tekst-piosenki" },
}
export const isExtraKind = (v: unknown): v is ExtraKind => typeof v === "string" && v in EXTRAS
export const EXTRA_TYPES: Record<string, string> = { mp3: "audio/mpeg", pdf: "application/pdf", png: "image/png", jpg: "image/jpeg" }

/** Rozpoznanie typu po nagłówku pliku (nie ufamy nazwie). */
export function sniffExt(buf: ArrayBuffer): string | null {
  const h = new Uint8Array(buf.slice(0, 8))
  if (h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46) return "pdf"
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47) return "png"
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return "jpg"
  if ((h[0] === 0x49 && h[1] === 0x44 && h[2] === 0x33) || (h[0] === 0xff && (h[1] & 0xe0) === 0xe0)) return "mp3"
  return null
}

const extraPath = (code: string, kind: ExtraKind, ext: string) => `piosenki/${code}/dodatek-${kind}.${ext}`

export async function listExtras(code: string): Promise<{ kind: ExtraKind; ext: string; size: number }[]> {
  if (!CODE_RE.test(code)) return []
  try {
    const { blobs } = await list({ prefix: `piosenki/${code}/dodatek-` })
    const out: { kind: ExtraKind; ext: string; size: number }[] = []
    for (const b of blobs) {
      const m = b.pathname.match(/dodatek-([a-z0-9]+)\.([a-z0-9]+)$/)
      if (m && isExtraKind(m[1])) out.push({ kind: m[1], ext: m[2], size: b.size })
    }
    const order: ExtraKind[] = ["version2", "poster", "card", "lyrics"]
    return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  } catch {
    return []
  }
}

export async function saveExtra(order: string, kind: ExtraKind, buf: ArrayBuffer, ext: string) {
  const code = await ensureCode(order)
  // podmiana: usuń poprzedni plik tego rodzaju w innym formacie
  const old = (await listExtras(code)).filter((x) => x.kind === kind && x.ext !== ext)
  await Promise.all(old.map((x) => del(extraPath(code, kind, x.ext)).catch(() => null)))
  await put(extraPath(code, kind, ext), Buffer.from(buf), { access: "private", contentType: EXTRA_TYPES[ext], addRandomSuffix: false, allowOverwrite: true })
  return code
}

export async function readExtra(code: string, kind: ExtraKind): Promise<{ buf: Buffer; ext: string } | null> {
  const x = (await listExtras(code)).find((e) => e.kind === kind)
  if (!x) return null
  try {
    const r = await get(extraPath(code, kind, x.ext), { access: "private" })
    if (!r || r.statusCode !== 200 || !r.stream) return null
    return { buf: Buffer.from(await new Response(r.stream).arrayBuffer()), ext: x.ext }
  } catch {
    return null
  }
}
