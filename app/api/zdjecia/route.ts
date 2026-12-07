import { NextResponse } from "next/server"
import { list, put } from "@vercel/blob"
import { randomBytes } from "node:crypto"
import { MAX_BYTES, MAX_PHOTOS, folder, videoOrder } from "@/lib/photos"

export const runtime = "nodejs"

const count = async (order: string) => (await list({ prefix: folder(order), limit: 100 })).blobs.length

// Stan: czy link jest ważny i ile zdjęć już jest.
export async function GET(req: Request) {
  const o = await videoOrder(new URL(req.url).searchParams.get("s"))
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 })
  try {
    return NextResponse.json({ ok: true, order: o.order, kid: o.kid, count: await count(o.order), max: MAX_PHOTOS })
  } catch {
    return NextResponse.json({ error: "storage" }, { status: 503 })
  }
}

// Jedno zdjęcie (JPEG pomniejszony w przeglądarce) na żądanie. Prywatny magazyn Vercel Blob.
export async function POST(req: Request) {
  const o = await videoOrder(new URL(req.url).searchParams.get("s"))
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const type = req.headers.get("content-type") ?? ""
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) return NextResponse.json({ error: "type" }, { status: 415 })
  const buf = Buffer.from(await req.arrayBuffer())
  if (!buf.length || buf.length > MAX_BYTES) return NextResponse.json({ error: "size" }, { status: 413 })
  try {
    if ((await count(o.order)) >= MAX_PHOTOS) return NextResponse.json({ error: "limit" }, { status: 409 })
    const ext = type.split("/")[1].replace("jpeg", "jpg")
    await put(`${folder(o.order)}${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`, buf, { access: "private", contentType: type, addRandomSuffix: false })
    return NextResponse.json({ ok: true, count: await count(o.order) })
  } catch (e) {
    console.error("[zdjecia]", (e as Error).message)
    return NextResponse.json({ error: "storage" }, { status: 503 })
  }
}
