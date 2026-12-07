# Bambi Song (robocze) – piosenki dla dzieci

Next.js 16, hosting Vercel (repo systembox-pl/songs; `main` = produkcja).

Strony: `/` (główna), `/stworz` (quiz, `?imie=` startuje od kroku 2, `?od=`, `?okazja=`, `?krok=`), `/zamowienie`, `/dziekujemy`, `/regulamin`, `/polityka-prywatnosci`.

## Zmienne środowiskowe (Vercel)
| Zmienna | Do czego |
|---|---|
| `STRIPE_SECRET_KEY` | płatność Stripe Checkout (PLN; metody: włącz BLIK, Przelewy24, karty, Apple/Google Pay w panelu Stripe). Bez klucza: w podglądach tryb testowy bez płatności, w produkcji błąd. |
| `STRIPE_WEBHOOK_SECRET` | podpis webhooka Stripe (`/api/stripe-webhook`, zdarzenia checkout.session.completed / async_payment_succeeded / async_payment_failed) → opłacone zamówienie (status `paid`) idzie na `ORDER_WEBHOOK_URL` lub `LEAD_WEBHOOK_URL`. |
| `LEAD_WEBHOOK_URL`, `LEAD_WEBHOOK_KEY` | lead z quizu, start płatności i opłacenie (JSON) → workflow n8n „Bambi Song: leady i zamówienia” (tajny adres webhooka – sam URL działa jak hasło; `LEAD_WEBHOOK_KEY` niepotrzebny). `ORDER_WEBHOOK_URL` – opcjonalnie osobny adres. |

Ceny: `lib/catalog.ts`. Teksty demo, FAQ, dane firmy: `lib/content.ts` (audio demo → `public/audio/` + pole `audio`). Bez podglądu piosenki przed zakupem (decyzja Jerzego 5.12).
