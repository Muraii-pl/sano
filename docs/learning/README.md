# Sano: materiały do nauki

Stan na: 2026-12-18 (commit 0f30387)

Opis aplikacji Sano do nauki przed rozmową rekrutacyjną: po co jest, jak działa i jak o niej opowiedzieć. Opisuje działający kod. Rzeczy, których jeszcze nie ma, są oznaczone „(planowane)”. Historii zmian tu nie ma, jest w `git log` i w `apps/*/CHANGELOG.md`.

## Sano w 30 sekund

Ułożenie jadłospisu na cały dzień tak, żeby zmieścić się w kaloriach, wymaga liczenia gramatur i makroskładników dla każdego przepisu i każdej liczby porcji. Sano jest dla domowników, którzy planują posiłki na tydzień: każdy ma profil z celem kcal i stałym układem posiłków, a do każdego posiłku wybiera przepis z przypisanej grupy. Aplikacja liczy makro dnia (każdy posiłek to jedna porcja), pokazuje, ile zjedzono i zaplanowano na tle celu, a przy gotowaniu przelicza gramy składników i miary domowe na dowolną liczbę porcji. Z zaplanowanych dni składa też listę zakupów, którą można odhaczać w sklepie i udostępnić drugiej osobie z domu, a zmiany widać u obu na bieżąco. Plan i listę da się też oglądać bez sieci, a oznaczenie posiłku i odhaczenie zakupu zapisuje się po powrocie połączenia. Wyróżnia ją porządek w danych: gramy jako jedyne źródło prawdy, zamienniki składników tylko do podglądu i katalog produktów z kontrolą spójności kalorii.

## Co czytać i w jakiej kolejności

| Plik                                                 | Co w nim jest                                                                                                      | Kiedy czytać                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| [przeglad.md](przeglad.md)                           | Problem, role, mapa systemu i ekranów, model danych, przepływ żądania, błędy, wdrożenie, wymagania niefunkcjonalne | Najpierw: obraz całości               |
| [slownik.md](slownik.md)                             | Pojęcia biznesowe w jednym–dwóch zdaniach                                                                          | Gdy jakieś słowo jest niejasne        |
| [konteksty/katalog.md](konteksty/katalog.md)         | Produkty i miary: reguły, przypadki użycia, cykl życia, walidacje, ostrzeżenie kcal                                | Po przeglądzie, w dowolnej kolejności |
| [konteksty/przepisy.md](konteksty/przepisy.md)       | Przepisy, grupy, zamienniki, przeliczanie porcji z przykładem liczbowym                                            | jw.                                   |
| [konteksty/planowanie.md](konteksty/planowanie.md)   | Profile, szablon posiłków, tydzień, plan dnia, stany posiłku, podsumowanie dnia, lista zakupów z planu             | jw.                                   |
| [konteksty/ustawienia.md](konteksty/ustawienia.md)   | Progi ostrzeżeń kcal zmieniane przez admina                                                                        | jw.                                   |
| [przekrojowe/interfejs.md](przekrojowe/interfejs.md) | Wygląd „Zeszyt w kratkę”, listy wyboru `Select` / `MultiSelect` / `Combobox`, dostępność                           | Przed pytaniami o frontend            |
| [przekrojowe/offline.md](przekrojowe/offline.md)     | Tryb offline web: migawka danych w telefonie, kolejka zmian, synchronizacja, konflikty                             | Przed pytaniami o PWA i brak sieci    |
| [przekrojowe/wydania.md](przekrojowe/wydania.md)     | Wersje i changelog aplikacji (Changesets), wydanie krok po kroku                                                   | Przed pytaniami o proces              |
| [decyzje.md](decyzje.md)                             | Decyzje produktowe z alternatywą i kosztem, czego świadomie nie ma, drobne ustalenia                               | Przed rozmową z PO lub team leadem    |
| [rozmowa.md](rozmowa.md)                             | Wersja 2-minutowa, historie STAR, pytania rekrutera (produktowe i techniczne), ćwiczenia                           | Na koniec, do powtórki                |
| [otwarte-pytania.md](otwarte-pytania.md)             | Rozbieżności dokumentacja–kod, otwarte pytania, kierunki rozwoju                                                   | Przed pytaniem „co dalej?”            |

Pliki w `konteksty/` mają sekcje w tej kolejności: **Po co** → **Reguły** (co i dlaczego) → **Przypadki użycia** → **Cykl życia** (tylko gdy obiekt ma stany) → **Walidacje** → **Gdzie w kodzie** → **Na rozmowie**. Między „Cykl życia” a „Gdzie w kodzie” mogą stać sekcje tematyczne (np. przeliczanie porcji, zapis w bazie, czas i współbieżność). Pliki w `przekrojowe/` zaczynają się od **Po co**, kończą na **Gdzie w kodzie** i **Na rozmowie**, a „Reguły” mają tylko wtedy, gdy obszar ma reguły.

## Skąd się biorą te pliki

Opisy aktualizują agenci `business-analyst` i `functional-analyst` przez `/opisy`, po każdej funkcji, po review (`CLAUDE.md`, Workflow pkt 9). Poprawiają opis w miejscu, bez sekcji z historią zmian. Linię „Stan na” ustawia `/opisy` po zakończeniu obu agentów, w formacie `Stan na: RRRR-MM-DD (commit <hash>)` albo `(commit <hash>, z niezacommitowanymi zmianami)`. Źródła: `CLAUDE.md`, `docs/architecture.md`, `docs/decisions/`, `tasks/lessons.md` i kod.
