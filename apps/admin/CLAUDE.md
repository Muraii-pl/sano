@AGENTS.md

# apps/admin (Next.js, panel admina)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy panelu admina.

- Cel MVP: dodawanie i edycja przepisów, czyli nazwy, zdjęcia, czasów, bazowej liczby porcji, kroków, wskazówek i grup (co najmniej jedna, może być kilka). Do tego składniki z gramaturą i miarą domową, zamienniki składników oraz słowniki produktów (makro na 100 g) i grup.
- Osobna aplikacja Next.js i osobny kontener. Dzięki temu można ją wystawić tylko w VPN i później zabezpieczyć niezależnie od `apps/web`.
- Bez logowania (MVP). Nie dodawaj obejść, które zakładają publiczny dostęp.
- Zapis przez Server Actions, które wołają use case'y z `@sano/core`. Walidacja wejścia (zod) siedzi w use case'ach.
- Desktop-first: to narzędzie do wprowadzania danych, wygoda formularzy jest ważniejsza niż wygląd.
- Podgląd makro przepisu liczony przez `packages/domain`.
- Wartości liczone z pól formularza (makro na porcję, kcal zamiennika, kcal produktu vs makro) pokazuj na żywo przez `@sano/core/preview`, nie po zapisie. Nie dodawaj w formularzach nowych linków wyprowadzających ze strony, bo gubią niezapisane pola (istniejące do `/miary`, `/grupy`, `/produkty` są w `tasks/todo.md` do poprawy).
- Zamiennik: ostrzeżenie (nie blokada), gdy jego kcal odbiega od oryginału o więcej niż próg tolerancji. Reguła porównania jest w `packages/domain` i przyjmuje próg jako parametr. Nie zaszywaj wartości w kodzie.
- Ustawienia aplikacji (np. próg tolerancji kcal, domyślnie 10%) admin zmienia w panelu. Zapisujemy je w bazie, nie w zmiennych środowiskowych.
- Komendy (z roota): `pnpm --filter @sano/admin dev|build|lint|typecheck`. Port 7411.
- Dane z bazy tylko przez `getAdminCore()` z `@sano/core/admin` (np. `getAdminCore().recipes.publish.execute(...)`). Fasady web (`@sano/core/web`) i `@sano/db` blokuje ESLint. Komponent czytający bazę: `await connection()` + `<Suspense>` w stronie.
