import { readFileSync } from "node:fs"
import { join } from "node:path"
import Link from "next/link"
import { marked } from "marked"
import { Footer } from "./ui"

/** Dokument prawny z pliku content/*.md (projekt KREA, do weryfikacji przez prawnika). */
export function Legal({ file }: { file: string }) {
  const md = readFileSync(join(process.cwd(), "content", file), "utf8")
  const html = marked.parse(md, { async: false }) as string
  return (
    <div className="page">
      <header style={{ padding: "16px 24px" }}>
        <Link href="/" className="logo">Bambi Song</Link>
      </header>
      <main className="legal" style={{ padding: "0 24px 32px" }} dangerouslySetInnerHTML={{ __html: html }} />
      <Footer />
    </div>
  )
}
