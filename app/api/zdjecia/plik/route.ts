import { get } from "@vercel/blob"
import { adminOk, folder } from "@/lib/photos"

export const runtime = "nodejs"

// Podgląd / pobranie jednego zdjęcia – tylko z kluczem obsługi.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const order = q.get("o")
  const p = q.get("p") ?? ""
  if (!adminOk(order, q.get("k")) || !p.startsWith(folder(order as string)) || p.includes("..")) return new Response("Brak dostępu", { status: 403 })
  const r = await get(p, { access: "private" })
  if (!r || r.statusCode !== 200) return new Response("Nie znaleziono", { status: 404 })
  return new Response(r.stream, {
    headers: {
      "content-type": r.blob.contentType,
      "cache-control": "private, max-age=300",
      ...(q.get("pobierz") ? { "content-disposition": `attachment; filename="${p.split("/").pop()}"` } : {}),
    },
  })
}
