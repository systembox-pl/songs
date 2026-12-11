import "server-only"
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { get, put } from "@vercel/blob"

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

export async function saveSong(o: { order: string; forD: string; fromD: string; lyrics: string; mp3: ArrayBuffer }): Promise<SongMeta> {
  const now = new Date().toISOString()
  const existing = await codeForOrder(o.order)
  const code = existing ?? newCode()
  const prev = existing ? await getMeta(existing) : null
  await put(`piosenki/${code}/piosenka.mp3`, Buffer.from(o.mp3), { access: "private", contentType: "audio/mpeg", addRandomSuffix: false, allowOverwrite: true })
  const meta: SongMeta = { code, order: o.order, forD: o.forD, fromD: o.fromD, lyrics: o.lyrics, created: prev?.created ?? now, updated: now }
  await putJson(`piosenki/${code}/meta.json`, meta)
  if (!existing) await putJson(`piosenki/zamowienia/${o.order}.json`, { code })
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
