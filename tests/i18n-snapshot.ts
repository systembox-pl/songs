// Zdjęcie tekstów generowanych przez kod (PL) – do porównania przed/po przebudowie pod języki.
// Uruchom: npx tsx --conditions=react-server tests/i18n-snapshot.ts > plik.json
import * as quiz from "../lib/quiz"
import * as email from "../lib/email"
import * as catalog from "../lib/catalog"

type A = quiz.Answers
const migrate: (a: A) => A = (quiz as unknown as { migrateAnswers?: (a: A) => A }).migrateAnswers ?? ((a) => a)
const base = { ...quiz.EMPTY }

const NAMES: [string, string][] = [
  ["Zosia", "Dziewczynka"], ["Zuzia", "Dziewczynka"], ["Maria", "Dziewczynka"], ["Maja", "Dziewczynka"], ["Lucja", "Dziewczynka"], ["Ola", "Dziewczynka"],
  ["Olga", "Dziewczynka"], ["Lena", "Dziewczynka"], ["Kuba", "Chłopiec"], ["Antek", "Chłopiec"], ["Staś", "Chłopiec"], ["Antoni", "Chłopiec"],
  ["Kacper", "Chłopiec"], ["Paweł", "Chłopiec"], ["Jan", "Chłopiec"], ["Franek", "Chłopiec"], ["Noemi", "Dziewczynka"], ["Igor", "Chłopiec"], ["Ida", ""], ["Tymek", ""],
]
const FROMS = ["Mama", "Tata", "Rodzice", "Babcia", "Dziadek", "Ciocia", "Wujek", "Chrzestna", "Chrzestny", ""]
const OCCS = ["Na dobranoc", "Na co dzień", "Na urodziny", "Na Święta", "Na imieniny", "Na chrzest lub roczek", "Na pocieszenie", "Bez okazji", ""]

const out: Record<string, unknown> = {}
const fx: A[] = []
NAMES.forEach(([n, s], i) => {
  fx.push({ ...base, kids: [{ name: n, sex: s, age: String((i % 9) + 1) }], from: FROMS[i % FROMS.length], occ: OCCS[i % OCCS.length], mood: "Radosny", style: "Rock", voice: "Głos kobiecy", likes: ["Zwierzęta", "Kosmos"], message: "Kochamy Cię", buyer: "Jan", email: "a@b.pl", phone: "500600700", terms: true })
})
fx.push({ ...base, kids: [{ name: "Zosia", sex: "Dziewczynka", age: "3" }, { name: "Antek", sex: "Chłopiec", age: "5" }], from: "Babcia", occ: "Na urodziny", mood: "Spokojny, kołysankowy", style: "Kołysanka", voice: "Głos męski", likes: ["Dinozaury"], likesOther: "piłka", message: "x", nick: "Zosieńka", pron: "Zo-sia", toy: "miś", pet: "kot", ritual: "bajka", callMe: "Baba" })
fx.push({ ...base, kids: [{ name: "Ola", sex: "Dziewczynka", age: "2" }, { name: "Lena", sex: "Dziewczynka", age: "4" }, { name: "Maja", sex: "Dziewczynka", age: "6" }], from: "", fromOther: "Pani Ania", occ: "", occOther: "Na zakończenie przedszkola", moodOther: "nostalgiczny", styleOther: "disco", message: "Brawo" })
fx.push({ ...base, kids: [{ name: "Kacper", sex: "Chłopiec", age: "10+" }], from: "Tata", occ: "Na Święta" })

out.fixtures = fx.map((raw, i) => {
  const a = migrate(raw)
  const f = quiz.forms(a)
  return {
    i,
    forms: f,
    songTitle: quiz.songTitle(f),
    taleTitle: quiz.taleTitle(f),
    imageSentence: quiz.imageSentence(a, f),
    placeholder: quiz.messagePlaceholder(a.from),
    summary: quiz.summaryLines(a),
  }
})
const sexOf = (s: string) => ((quiz as unknown as { migrateAnswers?: unknown }).migrateAnswers ? migrate({ ...base, kids: [{ name: "x", sex: s, age: "" }] }).kids[0].sex : s)
out.genitive = NAMES.map(([n, s]) => [n, quiz.genitive(n, sexOf(s) as never), quiz.instrumental(n, sexOf(s) as never)])
out.emails = {
  confirm: email.orderConfirmation({ order: "BS-TEST1", kidD: "Zosi", items: ["song", "version2", "video", "poster", "card", "lyrics", "tale"], packageName: "Magiczny prezent", deliverBy: "13.12.2026, 08:00", total: 127, photosUrl: "https://x/z", orderUrl: "https://x/o" }),
  confirmBasic: email.orderConfirmation({ order: "BS-TEST2", items: ["song"], total: 47 }),
  ready: email.songReady({ buyer: "Jan", forD: "Zosi", fromD: "Mamy", kidM: "Zosia", url: "https://x/p", extras: true }),
  upsell: email.upsellConfirmation({ order: "BS-TEST1", kidD: "Zosi", type: "package_upgrade", added: ["version2", "video"], amount: 50, packageName: "Wyjątkowy prezent", contents: ["song", "version2", "video"], photosUrl: "https://x/z", orderUrl: "https://x/o" }),
  tale: email.upsellConfirmation({ order: "BS-TEST1", type: "additional_story", added: [], tale: { who: "other", name: "Kuba", theme: "kosmos" }, amount: 37, packageName: "Magiczny prezent", contents: ["song", "tale"] }),
}
out.money = [0, 7, 37, 47, 97, 127, 9.99, 38.21, 1234.5].map((v) => catalog.zl(v))
out.items = catalog.ITEM_NAMES
out.packages = catalog.PACKAGES.map((p) => [p.id, p.name, p.subtitle, p.badge])
console.log(JSON.stringify(out, null, 1))
