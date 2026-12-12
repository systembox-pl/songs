import type { Info, InfoId } from "./packages"

/** Opisy i zdjęcia produktów do okienek ⓘ – wspólne dla koszyka i strony pozakupowej. */
export function productInfos(kid?: string, _many = false): Record<InfoId, Info> {
  return {
    video: {
      title: "Teledysk na YouTube",
      img: "/img/info-teledysk.webp",
      alt: "Telefon z teledyskiem ze zdjęciami rodzinnymi",
      text: <>Piosenka połączona z maksymalnie 10 zdjęciami dziecka. Otrzymasz niepubliczny link, którym możesz podzielić się z bliskimi.</>,
    },
    poster: {
      title: "Plakat piosenki",
      img: "/img/info-plakat.webp",
      ratio: "4 / 5",
      alt: "Plakat w ramce w stylu odtwarzacza muzyki z ilustracją i tytułem piosenki",
      text: <>Plakat z imieniem dziecka i tytułem piosenki w stylu odtwarzacza muzyki. Wydrukuj, opraw w ramkę i zachowaj na pamiątkę.</>,
    },
    card: {
      title: "Karta prezentowa",
      img: "/img/info-karta.webp",
      ratio: "4 / 5",
      alt: "Karta prezentowa z dedykacją i kodem QR",
      text: <>Karta z imieniem dziecka, dedykacją i kodem QR do odsłuchania piosenki. Wydrukuj ją i wręcz jako osobisty prezent.</>,
    },
    lyrics: {
      title: "Tekst piosenki do druku",
      img: "/img/info-tekst.webp",
      ratio: "4 / 5",
      alt: "Wydrukowany tekst piosenki w ozdobnej ramce",
      text: <>Pełny tekst piosenki w ozdobnej oprawie (PDF, A4). Do wspólnego śpiewania i na pamiątkę.</>,
    },
    tale: {
      title: "Bajka audio",
      img: "/img/info-bajka.webp",
      alt: "Okładka bajki z dzieckiem w roli głównej i słuchawki",
      text: <>{kid ? <b>{kid}</b> : "Twoje dziecko"} w roli głównej własnej magicznej przygody. 3–5 minut – idealna do słuchania przed snem.</>,
    },
  }
}
