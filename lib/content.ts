// Treści z makiety v2 (GRAF). Teksty demo są robocze – finalne: COPY + nagrania z produkcji.
// Pliki audio: wrzuć do public/audio/ i wpisz ścieżkę w `audio` (fragment 20–30 s od refrenu z imieniem).

export type Demo = {
  icon: "moon" | "bolt" | "sun" | "tree" | "cake" | "wheel"
  title: string
  from: string
  who: string
  len: string
  tags: string[]
  likes: string[]
  typed: string
  sung: string
  audio?: string
}

export const HERO_DEMO = { title: "Kołysanka dla Zuzi (4)", from: "od Babci Eli", len: "0:25", audio: undefined as string | undefined }
export const TALE_DEMO = {
  audio: undefined as string | undefined,
  text: "„…Tej nocy Zuzia wzięła misia Bubu za łapkę. – Nie bój się – szepnęła. – Jesteśmy najodważniejsi w całym ogrodzie. A kot Mruczek mrugnął do nich z parapetu…”",
}

export const DEMOS: Demo[] = [
  { icon: "moon", title: "Kołysanka dla Zuzi (4)", from: "od Babci Eli", who: "Babcia Ela", len: "2:40", tags: ["Kołysanka"], likes: ["kotki", "misie", "gwiazdy"], typed: "Mówię na nią „Żabko”. Zasypia z misiem Bubu. W domu mamy kota Mruczka.", sung: "Śpij, Żabko, gwiazdki już świecą,\nmiś Bubu tuli się do ciebie,\na Mruczek mruczy cicho w kącie…" },
  { icon: "bolt", title: "Rock o dinozaurach dla Antka (6)", from: "od Taty", who: "Tata", len: "2:15", tags: ["Rock"], likes: ["dinozaury", "klocki", "piłka"], typed: "Ulubiony: tyranozaur. Co sobotę budujemy z klocków. Antek zawsze woła „Tata, jeszcze raz!”.", sung: "Hej, Antek, tyranozaur z klocków stoi,\ntata woła „jeszcze raz!” –\nnikt się tu nie boi!" },
  { icon: "sun", title: "Spokojna piosenka dla Leny (2)", from: "od Mamy", who: "Mama", len: "1:50", tags: ["Na co dzień"], likes: ["kaczuszki", "kąpiel", "bańki"], typed: "Uwielbia kąpiel i bańki mydlane. Ma żółtą kaczuszkę, która pływa z nią w wannie.", sung: "Plum, plum, Lena w wannie,\nżółta kaczka płynie wolno,\nbańki lecą pod sufit…" },
  { icon: "tree", title: "Świąteczna piosenka dla Kuby (5)", from: "od Dziadka", who: "Dziadek", len: "2:30", tags: ["Święta"], likes: ["sanki", "pierniki", "śnieg"], typed: "Co roku pieczemy razem pierniki. Zjeżdżamy na sankach z górki za domem.", sung: "Dziadek z Kubą sanki biorą,\nz górki za domem w dół lecą,\na w kuchni pachną pierniki…" },
  { icon: "cake", title: "Urodzinowy pop dla Oli (7)", from: "od Chrzestnej", who: "Chrzestna", len: "2:20", tags: ["Urodziny", "Pop"], likes: ["taniec", "rysowanie", "konie"], typed: "Kończy 7 lat. Tańczy w zespole w szkole. Rysuje konie na każdej kartce.", sung: "Siedem świeczek, Ola tańczy,\nna kartce galopuje koń,\nsto lat, sto lat, w górę dłoń!" },
  { icon: "wheel", title: "Wesoła o traktorach dla Franka (3)", from: "od Rodziców", who: "Rodzice", len: "1:55", tags: ["Na co dzień"], likes: ["traktory", "koparki", "kałuże"], typed: "Na każdym spacerze szuka koparek. Skacze po kałużach w czerwonych kaloszach.", sung: "Brum, brum, jedzie traktor,\nFranek w czerwonych kaloszach\nhop! – prosto w kałużę!" },
]

export const FILTERS = ["Wszystkie", "Kołysanka", "Na co dzień", "Urodziny", "Święta", "Rock", "Pop"]

export const FAQ: [string, string][] = [
  ["Ile czeka się na piosenkę?", "Do 24 godzin, zwykle około 2 godzin. Link do piosenki przyjdzie e-mailem i SMS-em."],
  ["Czy imię będzie dobrze wymówione?", "W formularzu możesz wpisać, jak wymawia się imię lub zdrobnienie. Każdą piosenkę odsłuchujemy przed wysyłką."],
  ["Czy mogę dać piosenkę jako prezent?", "Tak. Dostajesz link, który możesz przesłać dalej, albo dodać pendrive z piosenką."],
  ["Jak mogę zapłacić?", "BLIK, Przelewy24, kartą, Apple Pay lub Google Pay."],
  ["Czy w piosence będą postacie z bajek?", "Nie. Piosenka jest o Twoim dziecku – o tym, co lubi i co przeżywacie razem."],
  ["Czy piosenki tworzy AI?", "Tak, korzystamy z narzędzi AI. Każdą piosenkę przed wysyłką sprawdza człowiek."],
  ["Czy zdjęcia dziecka będą publiczne?", "Nie. Teledysk jest na YouTube jako film niepubliczny – zobaczy go tylko ten, komu wyślesz link."],
]

// Dane do uzupełnienia przed startem (stopka, zaufanie).
export const COMPANY = {
  name: "[Nazwa firmy]",
  address: "[adres]",
  nip: "[NIP]",
  email: "[e-mail kontaktowy]",
  phone: "[telefon]",
}
