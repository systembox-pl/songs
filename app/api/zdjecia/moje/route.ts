import { get } from "@vercel/blob"
import { folder, photoAccess } from "@/lib/photos"

export const runtime = "nodejs"

// Podgląd własnego zdjęcia dla klienta (tylko z linkiem zamówienia): ?o=&k=&id=
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const o = await photoAccess(q)
  const id = q.get("id") ?? ""
  if (!o || !/^[0-9]+-[0-9a-f]{8}\.(jpg|png|webp|heic|heif)$/.test(id)) return new Response("Brak dostępu", { status: 403 })
  const r = await get(`${folder(o.order)}${id}`, { access: "private" })
  if (!r || r.statusCode !== 200) return new Response("Nie znaleziono", { status: 404 })
  return new Response(r.stream, { headers: { "content-type": r.blob.contentType, "cache-control": "private, max-age=300", "x-robots-tag": "noindex" } })
}
