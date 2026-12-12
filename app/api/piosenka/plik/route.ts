import { NextResponse } from "next/server"
import { EXTRAS, SONG_MAX_BYTES, isExtraKind, saveExtra, sniffExt, songKeyOk } from "@/lib/songs"

export const runtime = "nodejs"

// Obsługa wgrywa dodatek z pakietu (druga wersja, plakat, karta, tekst) – jeden plik na żądanie (limit Vercela ≈ 4,5 MB).
export async function POST(req: Request) {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ error: "Plik jest za duży (maks. 4 MB)." }, { status: 400 })
  }
  const order = String(form.get("o") ?? "").slice(0, 30)
  if (!songKeyOk(order, String(form.get("k") ?? "").slice(0, 64))) return NextResponse.json({ error: "Brak dostępu – użyj linku z Telegrama." }, { status: 403 })
  const kind = form.get("kind")
  if (!isExtraKind(kind)) return NextResponse.json({ error: "Nieznany rodzaj pliku." }, { status: 400 })
  const file = form.get("file")
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Brak pliku." }, { status: 400 })
  if (file.size > SONG_MAX_BYTES) return NextResponse.json({ error: `${EXTRAS[kind].label}: plik ma ponad 4 MB – zmniejsz go.` }, { status: 400 })
  const buf = await file.arrayBuffer()
  const ext = sniffExt(buf)
  if (!ext || !EXTRAS[kind].exts.includes(ext)) return NextResponse.json({ error: `${EXTRAS[kind].label}: dozwolone formaty ${EXTRAS[kind].exts.join(", ").toUpperCase()}.` }, { status: 400 })
  const code = await saveExtra(order, kind, buf, ext)
  return NextResponse.json({ ok: true, code, kind, ext })
}
