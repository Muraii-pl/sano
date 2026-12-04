---
description: Aktualizacja opisów w docs/learning po nowej funkcjonalności
---

Kolejność w workflow: zmiany w kodzie → `/review` → `/opisy`. Opisy aktualizujemy dopiero po review, żeby opisywały kod po poprawkach z review.

Opis w `docs/learning/` to kilka plików (spis w `docs/learning/README.md`), a w każdym są sekcje dwóch agentów. Dlatego uruchamiaj ich **po kolei, nie równolegle** (inaczej nadpiszą sobie zmiany w tych samych plikach):

1. Subagent `business-analyst`, tryb aktualizacji (od commitu z linii „Stan na” w `docs/learning/README.md`, z uwzględnieniem niezacommitowanych zmian).
2. Po jego zakończeniu (także z wynikiem „bez zmian”, który jest prawidłowy) subagent `functional-analyst`, w tym samym trybie. Przekaż mu błędy, które `business-analyst` zgłosił w jego sekcjach.
3. Ty: jeśli `functional-analyst` zgłosił błędy w sekcjach biznesowych, wróć do `business-analyst` (SendMessage), a gdy to niemożliwe, uruchom go ponownie z listą błędów do poprawy. Po tej poprawce nie uruchamiaj ponownie `functional-analyst`.
4. Ty: w `docs/learning/README.md` ustaw linię „Stan na” dokładnie w formacie `Stan na: RRRR-MM-DD (commit <hash>)`, gdzie `<hash>` to `git rev-parse --short HEAD`, albo `Stan na: RRRR-MM-DD (commit <hash>, z niezacommitowanymi zmianami)`, jeśli opis obejmuje niezacommitowane zmiany. Agenci czytają z tej linii commit bazowy.
5. Sprawdź: brak sekcji „Co się zmieniło” / „Aktualizacja”, linki względne i kotwice działają, `pnpm format:check` przechodzi dla `docs/learning`.

Gdy skończą, przedstaw krótko:

- które pliki i sekcje się zmieniły,
- nowe rzeczy, które warto umieć powiedzieć na rozmowie,
- rozbieżności między dokumentacją a kodem oraz otwarte pytania.

Plików poza `docs/learning/` nie zmieniaj.
