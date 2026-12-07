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

export const HERO_DEMO = { title: "Piosenka dla Zosi", from: "od Babci", len: "0:59", audio: "/audio/zosia-od-babci.mp3" as string | undefined }
export const TALE_DEMO = {
  audio: undefined as string | undefined,
  text: "„…Tej nocy Zuzia wzięła misia Bubu za łapkę. – Nie bój się – szepnęła. – Jesteśmy najodważniejsi w całym ogrodzie. A kot Mruczek mrugnął do nich z parapetu…”",
}

// Prawdziwe nagrania demo (Jerzy, 7.12.2026). Fragment = refren, słowo w słowo z nagrania (spisane z nagrań).
export const DEMOS: Demo[] = [
  {
    icon: "sun",
    title: "Piosenka dla Zosi od Babci",
    from: "od Babci",
    who: "Babcia",
    len: "0:59",
    tags: ["Na co dzień"],
    likes: ["miś", "poranki", "uśmiech"],
    typed: "Mówię na nią „słoneczko”. Wszędzie chodzi z misiem pod pachą. Budzi się zawsze z uśmiechem – to moje szczęście.",
    sung: "Zosiu, Zosiu, słoneczko nasze,\nśpiewa o tobie każdy poranek.\nZ misiem pod pachą, z uśmiechem od ucha,\nświat się rozjaśnia, gdy tylko wstajesz.",
    audio: "/audio/zosia-od-babci.mp3",
  },
  {
    icon: "wheel",
    title: "Piosenka dla Antka od Dziadka",
    from: "od Dziadka",
    who: "Dziadek",
    len: "0:59",
    tags: ["Na co dzień"],
    likes: ["dinozaury", "autka", "błoto"],
    typed: "Zawsze ma w kieszeni dinozaura, wraca z kolanami w błocie. Rano biega w piżamie z autkiem. Woła „Dziadku, patrz!” i pyta o gwiazdy, psa i chmury.",
    sung: "Antek, Antek, mały odkrywco,\ncały świat jest twoją drogą.\nZ dinozaurem w kieszeni, z błotem na kolanach\nbiegniesz, a my idziemy za tobą.",
    audio: "/audio/antek-od-dziadka.mp3",
  },
  {
    icon: "moon",
    title: "Kołysanka dla Stasia od Taty",
    from: "od Taty",
    who: "Tata",
    len: "1:00",
    tags: ["Kołysanka"],
    likes: ["gwiazdy", "bieganie z tatą"],
    typed: "Kołysanka na dobranoc. Jutro znowu idziemy razem pobiegać. Pamiętam, jak zasypiał z małą rączką w mojej dłoni.",
    sung: "Śpij, Stasiu, śpij, noc jest już blisko,\ntata jest przy tobie, tata jest tu.\nGwiazdy zapalają małe lampeczki,\nmiękko ci szepczą: dobranoc, śpij.",
    audio: "/audio/stas-od-taty.mp3",
  },
]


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
