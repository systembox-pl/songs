import { NextResponse } from "next/server"
import { list } from "@vercel/blob"
import { adminKey, folder, isPhoto, photoAccess } from "@/lib/photos"
import { origin, postWebhook } from "@/lib/server"

export const runtime = "nodejs"

// Klient skończył dodawać zdjęcia → powiadomienie (n8n / Telegram) z linkiem do podglądu dla obsługi.
export async function POST(req: Request) {
  const o = await photoAccess(new URL(req.url).searchParams)
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const blobs = (await list({ prefix: folder(o.order), limit: 100 })).blobs.filter((b) => isPhoto(b.pathname))
  const preview = `${origin(req)}/zdjecia/podglad?o=${o.order}&k=${adminKey(o.order)}`
  await postWebhook(process.env.ORDER_WEBHOOK_URL ?? process.env.LEAD_WEBHOOK_URL, { status: "photos", order: o.order, kid: o.kid, count: blobs.length, preview })
  return NextResponse.json({ ok: true, count: blobs.length })
}
