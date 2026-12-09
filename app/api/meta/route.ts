import { NextResponse, after } from "next/server"
import { eventId, reqUser, sendMeta, testCode } from "@/lib/meta"

export const runtime = "nodejs"

// Zdarzenia z przeglądarki, które nie mają własnego żądania do API (start quizu) → Meta Conversions API.
export async function POST(req: Request) {
  let body: { event?: unknown; eventId?: unknown; url?: unknown; fbc?: unknown; fbp?: unknown; test?: unknown; custom?: { content_name?: unknown } }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  if (body.event !== "ViewContent") return NextResponse.json({ error: "event" }, { status: 400 })
  const id = eventId(body.eventId, "")
  if (!id) return NextResponse.json({ error: "id" }, { status: 400 })
  const name = typeof body.custom?.content_name === "string" ? body.custom.content_name.slice(0, 60) : undefined
  after(() =>
    sendMeta({
      name: "ViewContent",
      id,
      url: typeof body.url === "string" ? body.url : undefined,
      user: reqUser(req, body),
      test: testCode(body.test),
      custom: { content_name: name, content_type: "product" },
    }),
  )
  return NextResponse.json({ ok: true })
}
