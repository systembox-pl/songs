// Kontrola tłumaczeń: npm run i18n:check
// 1) każdy język ma te same zmienne {…} co PL (brak kluczy wyłapuje już TypeScript przy budowaniu);
// 2) spis polskiego tekstu wpisanego na sztywno w kodzie stron (do przeniesienia do messages/pl.ts przed 1. językiem).
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import pl from "../messages/pl"
import { MARKETS } from "../lib/markets"

type Tree = { [k: string]: string | Tree }
const flat = (t: Tree, p = ""): [string, string][] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[p + k, v] as [string, string]] : flat(v, p + k + ".")))
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",")

let errors = 0
const base = new Map(flat(pl as unknown as Tree))
const langs = [...new Set(Object.values(MARKETS).map((m) => m.lang))]
for (const lang of langs) {
  if (lang === "pl") continue
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const d = require(`../messages/${lang}`).default as Tree
  for (const [k, v] of flat(d)) {
    if (!base.has(k)) { console.log(`✗ ${lang}: nadmiarowy klucz ${k}`); errors++ }
    else if (vars(base.get(k)!) !== vars(v)) { console.log(`✗ ${lang}: ${k} – zmienne {${vars(v)}} zamiast {${vars(base.get(k)!)}}`); errors++ }
  }
  for (const k of base.keys()) if (!flat(d).some(([x]) => x === k)) { console.log(`✗ ${lang}: brak klucza ${k}`); errors++ }
}
for (const m of Object.values(MARKETS)) {
  for (const f of [m.legal.terms, m.legal.privacy]) {
    try { statSync(join("content", m.id === "pl-PL" ? "" : m.id, f)) } catch { console.log(`✗ ${m.id}: brak dokumentu prawnego content/${m.id}/${f}`); if (m.active) errors++ }
  }
}

// spis tekstu PL na sztywno (bez: słowników, gramatyki PL, szablonów maili PL, treści prawnych, panelu obsługi – ten zostaje po polsku)
const SKIP = [/^messages\//, /^lib\/grammar\/pl\.ts$/, /^lib\/emails\/pl\.ts$/, /^content\//, /^app\/obsluga\//, /^components\/song-upload\.tsx$/, /^lib\/markets\.ts$/, /^scripts\//, /^tests\//]
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|md)$/.test(f) ? [p] : []
})
const rows: [string, number][] = []
for (const f of [...walk("app"), ...walk("components"), ...walk("lib")]) {
  if (SKIP.some((r) => r.test(f))) continue
  const n = readFileSync(f, "utf8").split("\n").filter((l) => /[ąęłśżźćńóĄĘŁŚŻŹĆŃÓ]/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l)).length
  if (n) rows.push([f, n])
}
rows.sort((a, b) => b[1] - a[1])
console.log(`\nTekst PL na sztywno (linie) – do przeniesienia przed uruchomieniem 1. języka: ${rows.reduce((s, r) => s + r[1], 0)}`)
for (const [f, n] of rows) console.log(`  ${String(n).padStart(4)}  ${f}`)
console.log(errors ? `\n${errors} błędów w tłumaczeniach.` : "\nTłumaczenia: OK (zmienne i dokumenty prawne aktywnych rynków).")
process.exit(errors ? 1 : 0)
