import { NextResponse } from "next/server"
import { del, get, list, put } from "@vercel/blob"
import { randomBytes } from "node:crypto"
import { MAX_BYTES, MAX_PHOTOS, ORDER_FILE, folder, isPhoto, photoAccess } from "@/lib/photos"

export const runtime = "nodejs"

type Photo = { id: string; path: string }

/** Zdjęcia zamówienia w kolejności ustawionej przez klienta (nowe – na końcu). */
async function photos(order: string): Promise<Photo[]> {
  const { blobs } = await list({ prefix: folder(order), limit: 100 })
  const all = blobs.filter((b) => isPhoto(b.pathname)).map((b) => ({ id: b.pathname.split("/").pop() as string, path: b.pathname }))
  let seq: string[] = []
  try {
    const r = await get(`${folder(order)}${ORDER_FILE}`, { access: "private", useCache: false })
    if (r?.statusCode === 200 && r.stream) seq = JSON.parse(await new Response(r.stream).text())
  } catch {
    /* bez kolejności */
  }
  const pos = (id: string) => (seq.includes(id) ? seq.indexOf(id) : 1000 + all.findIndex((p) => p.id === id))
  return all.sort((a, b) => pos(a.id) - pos(b.id))
}

const saveSeq = (order: string, ids: string[]) =>
  put(`${folder(order)}${ORDER_FILE}`, JSON.stringify(ids), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true })

const ID_RE = /^[0-9]+-[0-9a-f]{8}\.(jpg|png|webp|heic|heif)$/

// Stan: czy link jest ważny i jakie zdjęcia już są (identyfikatory – podgląd przez /api/zdjecia/moje).
export async function GET(req: Request) {
  const o = await photoAccess(new URL(req.url).searchParams)
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 })
  try {
    const list = await photos(o.order)
    return NextResponse.json({ ok: true, order: o.order, kid: o.kid, count: list.length, max: MAX_PHOTOS, photos: list.map((p) => p.id) })
  } catch {
    return NextResponse.json({ error: "storage" }, { status: 503 })
  }
}

// Jedno zdjęcie na żądanie (JPEG pomniejszony w przeglądarce = bez metadanych EXIF/GPS). Prywatny Vercel Blob.
export async function POST(req: Request) {
  const o = await photoAccess(new URL(req.url).searchParams)
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const type = req.headers.get("content-type") ?? ""
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) return NextResponse.json({ error: "type" }, { status: 415 })
  const buf = Buffer.from(await req.arrayBuffer())
  if (!buf.length || buf.length > MAX_BYTES) return NextResponse.json({ error: "size" }, { status: 413 })
  // zawartość musi zgadzać się z typem (nie ufamy nagłówkowi)
  const h = buf.subarray(0, 12)
  const real =
    h[0] === 0xff && h[1] === 0xd8 ? "jpeg" : h[0] === 0x89 && h[1] === 0x50 ? "png" : h.toString("ascii", 8, 12) === "WEBP" ? "webp" : h.toString("ascii", 4, 8) === "ftyp" ? "heic" : ""
  if (!real) return NextResponse.json({ error: "type" }, { status: 415 })
  try {
    const now = await photos(o.order)
    if (now.length >= MAX_PHOTOS) return NextResponse.json({ error: "limit" }, { status: 409 })
    const id = `${Date.now()}-${randomBytes(4).toString("hex")}.${real === "jpeg" ? "jpg" : real}`
    await put(`${folder(o.order)}${id}`, buf, { access: "private", contentType: real === "heic" ? "image/heic" : `image/${real}`, addRandomSuffix: false })
    await saveSeq(o.order, [...now.map((p) => p.id), id])
    return NextResponse.json({ ok: true, id, count: now.length + 1 })
  } catch (e) {
    console.error("[zdjecia]", (e as Error).message)
    return NextResponse.json({ error: "storage" }, { status: 503 })
  }
}

// Usunięcie zdjęcia: ?id=…
export async function DELETE(req: Request) {
  const q = new URL(req.url).searchParams
  const o = await photoAccess(q)
  const id = q.get("id") ?? ""
  if (!o || !ID_RE.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 })
  try {
    await del(`${folder(o.order)}${id}`)
    const rest = (await photos(o.order)).map((p) => p.id).filter((x) => x !== id)
    await saveSeq(o.order, rest)
    return NextResponse.json({ ok: true, photos: rest })
  } catch {
    return NextResponse.json({ error: "storage" }, { status: 503 })
  }
}

// Nowa kolejność: { ids: [...] } – tylko istniejące zdjęcia tego zamówienia.
export async function PUT(req: Request) {
  const o = await photoAccess(new URL(req.url).searchParams)
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const body = await req.json().catch(() => ({}))
  const have = (await photos(o.order)).map((p) => p.id)
  const ids = (Array.isArray(body.ids) ? body.ids : []).filter((x: unknown) => typeof x === "string" && have.includes(x))
  const full = [...ids, ...have.filter((x) => !ids.includes(x))]
  await saveSeq(o.order, full)
  return NextResponse.json({ ok: true, photos: full })
}
