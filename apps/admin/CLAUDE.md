# apps/admin (Next.js, panel admina)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy panelu admina.

- Cel MVP: dodawanie i edycja przepisów, czyli nazwy, zdjęcia, czasów, bazowej liczby porcji, kroków, wskazówek i grupy. Do tego składniki z gramaturą i miarą domową, zamienniki składników oraz słowniki produktów (makro na 100 g) i grup.
- Osobna aplikacja Next.js i osobny kontener. Dzięki temu można ją wystawić tylko w VPN i później zabezpieczyć niezależnie od `apps/web`.
- Bez logowania (MVP). Nie dodawaj obejść, które zakładają publiczny dostęp.
- Zapis przez Server Actions do `packages/db`. Walidacja wejścia po stronie serwera (TODO: zod).
- Desktop-first: to narzędzie do wprowadzania danych, wygoda formularzy jest ważniejsza niż wygląd.
- Podgląd makro przepisu liczony przez `packages/domain`.
- Zamiennik: ostrzeżenie (nie blokada), gdy jego kcal odbiega od oryginału o więcej niż próg tolerancji. Reguła porównania jest w `packages/domain` i przyjmuje próg jako parametr. Nie zaszywaj wartości w kodzie.
- Ustawienia aplikacji (np. próg tolerancji kcal, domyślnie 10%) admin zmienia w panelu. Zapisujemy je w bazie, nie w zmiennych środowiskowych.
- Komendy (dev, test, lint, build): TODO po scaffoldzie.
