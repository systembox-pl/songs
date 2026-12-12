// Treści stron (widok D, GRAF 7.12; COPY v1.3).

export const CONTACT_EMAIL = "kontakt@bambisong.com" // skrzynkę trzeba założyć (OVH – MX bambisong.com)

/** Pasek świąteczny: do 22.12, 23:59 (COPY 1.10, 2.1). */
export const XMAS_TEXT = "Zdążysz przed Świętami – zamów do 22.12"
export const XMAS_AFTER = "Zwykle gotowa w 2 godziny"
export const XMAS_END = new Date("2026-12-22T23:59:59+01:00")

export const IMG = {
  hero: "/img/hero-sluchawki.webp",
  start: "/img/start-mis.webp",
  thanks: "/img/podziekowanie.webp",
  siblings: "/img/rodzenstwo.webp",
  pakiet: "/img/pakiet.webp",
  tale: "/img/bajka.webp",
  pendrive: "/img/pendrive.webp",
  video: "/img/teledysk.webp",
}

export type Demo = { title: string; sub: string; bg: string; who: string; typed: string; message: string; lyric: string; audio: string }

// Prawdziwe nagrania (Jerzy 7.12) – fragmenty 25 s od refrenu z imieniem. Tekst fragmentu słowo w słowo z nagrania.
// Pola „co wpisano” – przykładowe, dopasowane do refrenów (COPY: do podmiany na dosłowne wpisy, gdy będą).
export const DEMOS: Demo[] = [
  {
    title: "Zosia, od Babci",
    sub: "na co dzień · refren z imieniem · 0:25",
    bg: "#FFC93C",
    who: "Co wpisała Babcia",
    typed: "Mówię na nią słoneczko. Wszędzie chodzi z misiem pod pachą i budzi się z uśmiechem.",
    message: "Chcę, żeby wiedziała, że jest moim szczęściem",
    lyric: "Zosiu, Zosiu, słoneczko nasze,\nśpiewa o tobie każdy poranek.\nZ misiem pod pachą, z uśmiechem od ucha…",
    audio: "/audio/zosia-od-babci-25s.mp3",
  },
  {
    title: "Antek, od Dziadka",
    sub: "przygoda · refren z imieniem · 0:25",
    bg: "#4CC9A0",
    who: "Co wpisał Dziadek",
    typed: "Kocha dinozaury i kałuże. Ciągle woła: „Dziadku, patrz!”.",
    message: "Jesteś naszą najlepszą przygodą",
    lyric: "Antek, Antek, mały odkrywco,\ncały świat jest twoją drogą.\nZ dinozaurem w kieszeni, z błotem na kolanach…",
    audio: "/audio/antek-od-dziadka-25s.mp3",
  },
  {
    title: "Staś, od Taty",
    sub: "kołysanka · refren z imieniem · 0:25",
    bg: "#B79CF2",
    who: "Co wpisał Tata",
    typed: "Kołysanka na dobranoc. Zasypia, kiedy siedzę obok.",
    message: "Tata jest zawsze przy Tobie",
    lyric: "Śpij, Stasiu, śpij, noc jest już blisko,\ntata jest przy tobie, tata jest tu…",
    audio: "/audio/stas-od-taty-25s.mp3",
  },
]

export const HERO_DEMO = DEMOS[0]

export const STEPS = [
  { n: "1", title: "Opowiedz o dziecku", text: "Imię, wiek, co lubi i co chcesz mu powiedzieć.", bg: "#FFC93C" },
  { n: "2", title: "Tworzymy piosenkę", text: "Z imieniem, szczegółami i Twoimi słowami.", bg: "#5FB7F0" },
  { n: "3", title: "Dostajesz link", text: "E-mailem i SMS-em, zwykle w 2 godziny.", bg: "#4CC9A0" },
]

export const GETS = [
  "Piosenka MP3 (ok. 2–3 minuty) z imieniem dziecka i Twoimi słowami",
  "Tekst piosenki na stronie z piosenką – do śpiewania razem",
  "Link e-mailem i SMS-em – zwykle w 2 h",
]

export const FAQ: [string, string][] = [
  ["Ile czeka się na piosenkę?", "Zwykle około 2 godzin, najpóźniej 24 godziny. Link przyjdzie e-mailem i SMS-em."],
  ["Czy piosenkę tworzy sztuczna inteligencja?", "Tak, tekst i melodię tworzymy z pomocą AI – na podstawie tego, co wpiszesz o dziecku. Dzięki temu piosenka jest gotowa w kilka godzin i kosztuje 47 zł."],
  ["Czy imię będzie dobrze wymówione?", "W pierwszym kroku możesz wpisać, jak się wymawia imię albo zdrobnienie."],
  ["Czy mogę zwrócić piosenkę?", "Piosenka powstaje specjalnie dla dziecka, dlatego po jej dostarczeniu nie przysługuje prawo odstąpienia od umowy. Przed zapłatą zobaczysz podsumowanie i możesz każdą odpowiedź zmienić."],
]

// Oficjalne logotypy (GRAF 8.12 – źródła w kreacje/piosenki-dzieci-widok-d-graf.md). Plik w public/pay/ → logo; brak pliku → plakietka z nazwą.
export const PAY_METHODS: { name: string; file?: string }[] = [
  { name: "BLIK", file: "blik.png" },
  { name: "Przelewy24", file: "przelewy24.png" },
  { name: "Visa", file: "visa.png" },
  { name: "Mastercard", file: "mastercard.svg" },
  { name: "Apple Pay", file: "apple-pay.png" },
  { name: "Google Pay", file: "google-pay.png" },
]
