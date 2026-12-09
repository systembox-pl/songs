import { NextResponse, after } from "next/server"
import { eventId, reqUser, sendMeta, testCode } from "@/lib/meta"
import { cleanAnswers, leadPayload, newId, postWebhook, validLead } from "@/lib/server"

export const runtime = "nodejs"

// Ekran 9 quizu: zapis leada (kontakt + odpowiedzi) zanim klient przejdzie do płatności.
export async function POST(req: Request) {
  let body: { answers?: unknown; page?: unknown; eventId?: unknown; fbc?: unknown; fbp?: unknown; test?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const a = cleanAnswers(body.answers)
  const bad = validLead(a)
  if (bad) return NextResponse.json({ error: bad }, { status: 400 })

  const id = newId()
  const sent = await postWebhook(process.env.LEAD_WEBHOOK_URL, leadPayload(id, a, { status: "lead", page: typeof body.page === "string" ? body.page.slice(0, 500) : "" }))
  if (!sent) console.warn(`[lead] ${id}: brak LEAD_WEBHOOK_URL albo błąd webhooka – lead nie został przekazany dalej`)
  // Meta: koniec quizu = „Dokończ rejestrację” (bez danych dziecka)
  after(() =>
    sendMeta({
      name: "CompleteRegistration",
      id: eventId(body.eventId, `lead_${id}`),
      url: typeof body.page === "string" ? body.page : undefined,
      user: { ...reqUser(req, body), email: a.email, phone: a.phone, firstName: a.buyer, externalId: id },
      test: testCode(body.test),
      custom: { content_name: "quiz" },
    }),
  )
  return NextResponse.json({ id })
}
