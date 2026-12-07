import { NextResponse } from "next/server"
import { cleanAnswers } from "@/lib/server"
import { genitive, summaryLines } from "@/lib/quiz"

export const runtime = "nodejs"
export const maxDuration = 30

const enabled = () => !!process.env.ANTHROPIC_API_KEY

export async function GET() {
  return NextResponse.json({ enabled: enabled() })
}

// Pierwsza zwrotka z odpowiedzi z quizu – pokazywana na stronie zamówienia, zanim klient zapłaci.
export async function POST(req: Request) {
  if (!enabled()) return NextResponse.json({ error: "disabled" }, { status: 503 })
  let body: { answers?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }
  const a = cleanAnswers(body.answers)
  if (!a.name) return NextResponse.json({ error: "name" }, { status: 400 })

  const facts = [
    `Imię dziecka: ${a.name}${a.nick ? ` (zdrobnienie: ${a.nick})` : ""}`,
    a.sex ? `Płeć: ${a.sex}` : "",
    ...summaryLines(a).slice(1).map(([k, v]) => `${k}: ${v}`),
  ]
    .filter(Boolean)
    .join("\n")

  const prompt = `Napisz PIERWSZĄ ZWROTKĘ (dokładnie 4 krótkie wersy) piosenki dla dziecka po polsku.
Dane z formularza:
${facts}

Zasady:
- Imię dziecka (albo zdrobnienie) musi paść w zwrotce, poprawnie odmienione (np. „dla ${genitive(a.name, a.sex)}”).
- Użyj 2–3 konkretnych szczegółów z danych (ulubione rzeczy, przytulanka, zwierzątko, rytuał), dopasuj do okazji i nastroju.
- Prosty, ciepły język dla małego dziecka, naturalny rytm, rymy tam, gdzie brzmią naturalnie.
- Bez postaci z bajek, filmów i znanych marek. Bez cytowania istniejących piosenek.
- Zwróć tylko 4 wersy, każdy w nowej linii, bez tytułu i komentarza.`

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY as string,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.VERSE_MODEL ?? "claude-haiku-5-5",
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(20000),
    })
    const data = (await res.json()) as { content?: { type: string; text?: string }[] }
    const text = (data.content ?? [])
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("")
      .trim()
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 4)
      .join("\n")
    if (!res.ok || !text) return NextResponse.json({ error: "generation" }, { status: 502 })
    return NextResponse.json({ verse: text })
  } catch {
    return NextResponse.json({ error: "generation" }, { status: 502 })
  }
}
