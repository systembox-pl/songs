import { getMeta, readSongFile } from "@/lib/songs"

export const runtime = "nodejs"

// Plik MP3 piosenki – z obsługą zakresów (Range), bez tego Safari na iPhonie nie odtworzy i nie przewinie nagrania.
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const file = await readSongFile(code)
  if (!file) return new Response("Nie znaleziono", { status: 404 })
  const download = new URL(req.url).searchParams.has("pobierz")
  let name = "piosenka-bambi-song.mp3"
  if (download) {
    const meta = await getMeta(code)
    if (meta?.forD) name = `Piosenka-dla-${meta.forD.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L").replace(/[^A-Za-z0-9]+/g, "-")}.mp3`
  }
  const base: Record<string, string> = {
    "content-type": "audio/mpeg",
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=3600",
    ...(download ? { "content-disposition": `attachment; filename="${name}"` } : {}),
  }
  const size = file.length
  const m = (req.headers.get("range") ?? "").match(/^bytes=(\d*)-(\d*)$/)
  if (m && !download) {
    let start = m[1] ? parseInt(m[1], 10) : size - parseInt(m[2] || "0", 10)
    let end = m[1] && m[2] ? parseInt(m[2], 10) : size - 1
    if (!m[1]) end = size - 1
    start = Math.max(0, start)
    end = Math.min(end, size - 1)
    if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } })
    return new Response(new Uint8Array(file.subarray(start, end + 1)), {
      status: 206,
      headers: { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    })
  }
  return new Response(new Uint8Array(file), { headers: { ...base, "content-length": String(size) } })
}
