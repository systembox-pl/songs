// Słownik PL – WZÓR dla wszystkich języków. Każdy inny język (messages/<lang>.ts) musi mieć
// dokładnie te same klucze (sprawdza TypeScript przy budowaniu) i te same zmienne {…} (npm run i18n:check).
// Tekst w języku rynku; kody (np. "birthday") są wspólne dla wszystkich języków i trafiają do zamówień.

const pl = {
  /** Etykiety odpowiedzi z quizu (kod → tekst na ekranie). */
  options: {
    sex: { girl: "Dziewczynka", boy: "Chłopiec" },
    from: { mom: "Mama", dad: "Tata", parents: "Rodzice", grandma: "Babcia", grandpa: "Dziadek", aunt: "Ciocia", uncle: "Wujek", godmother: "Chrzestna", godfather: "Chrzestny" },
    occ: { bedtime: "Na dobranoc", everyday: "Na co dzień", birthday: "Na urodziny", christmas: "Na Święta", nameday: "Na imieniny", christening: "Na chrzest lub roczek", comfort: "Na pocieszenie", none: "Bez okazji" },
    mood: { calm: "Spokojny, kołysankowy", happy: "Radosny", funny: "Zabawny", moving: "Wzruszający", energetic: "Pełen energii" },
    style: { lullaby: "Kołysanka", kids: "Klasyczna dziecięca", pop: "Pop", rock: "Rock", acoustic: "Akustyczna z gitarą" },
    voice: { female: "Głos kobiecy", male: "Głos męski" },
    likes: { animals: "Zwierzęta", dinosaurs: "Dinozaury", space: "Kosmos", dance: "Taniec", drawing: "Rysowanie", blocks: "Klocki", sea: "Morze", cars: "Samochody" },
  },
  /** Odpowiedzi tekstowe w podsumowaniu zamówienia (CRM, Telegram, panel). */
  summary: { for: "Dla", from: "Od", occ: "Okazja", style: "Styl", likes: "Lubi", message: "Przesłanie", ours: "Wasze", nick: "Zdrobnienie", pron: "Wymowa", age: "{age} l." },
  /** Strona płatności (/platnosc). */
  payment: {
    title: "Płatność",
    loading: "Wczytujemy bezpieczny formularz płatności…",
    errorTitle: "Nie udało się wczytać płatności",
    errorText: "Sprawdź połączenie z internetem i spróbuj jeszcze raz. Twoje odpowiedzi są zapisane.",
    retry: "Wróć i spróbuj ponownie",
    footer: "Jednorazowa płatność, bez abonamentu. Płatność obsługuje Stripe – nie zapisujemy danych karty.",
  },
  /** SMS do klienta (bez polskich znaków – rynek PL ma sms.ascii). */
  sms: { songReady: "Piosenka dla {forD} jest gotowa! Posluchaj i pobierz: {url}" },
} as const

export default pl
