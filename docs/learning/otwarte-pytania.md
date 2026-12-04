# Otwarte pytania, rozbieżności i kierunki rozwoju

Co jest jeszcze nieustalone, gdzie dokumentacja i kod mogą się różnić i co planujemy dalej. Ustalone decyzje są w [decyzjach](decyzje.md).

## Rozbieżności między dokumentacją a kodem

Opis w `docs/learning/` zgadza się z kodem na dzień z [README](README.md). Znane rozbieżności między innymi dokumentami repo a kodem lub decyzjami:

- `docs/decisions/003-ui-theme.md` zapowiada linię marginesu (`MarginList`) „później dla pozycji posiłków”. Decyzja użytkownika z 2026-12-02 (`tasks/lessons.md`, sekcja UI) to cofnęła: margines tylko w krokach przepisu. ADR nie ma o tym adnotacji.

## Otwarte pytania

1. **Wersja w `pnpm dev`** zostaje stara po `release:version` do restartu serwera (opisane w `docs/conventions.md`). Czy to wystarcza, czy `next.config.ts` ma ją odświeżać? Nie ustalono.
2. **`release:status` jest tylko przypomnieniem** (nie widzi zmian tylko w `packages/*`). Czy dodać hook lub krok w `/review`, który to wymusza? ADR 006 tego nie zakłada.
3. **Czytniki ekranu:** listy wyboru (`Select`, `MultiSelect`, `Combobox`) sprawdzono tylko drzewem dostępności w Playwright, nie w NVDA ani VoiceOver.
4. **Kolejność miar produktu:** dziś alfabetyczna (`toProduct` sortuje po nazwie, [katalog](konteksty/katalog.md)). Czy po zapisie ma zostać kolejność wpisania przez admina? Wymagałoby to pola pozycji w `HouseholdMeasure`, czyli zmiany schematu.
5. **`Combobox` w `apps/web`** (np. wybór przepisu): wymaga sprawdzenia iOS: klawiatura ekranowa, `text-base`, cel dotyku szewronu (JSDoc w `combobox.tsx`). Do tego czasu w web tylko `Select`.

## Kierunki rozwoju

Z `tasks/todo.md`, `tasks/ui-backlog.md` i dokumentów. Ocena wartości to propozycja.

| Kierunek                                                               | Stan                                                                     | Wartość dla użytkownika                                   |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------- |
| Zdjęcie potrawy: upload w adminie, wyświetlanie w web                  | Plan w `tasks/todo.md` czeka na akceptację; pole `imageUrl` w bazie jest | Średnia: łatwiejszy wybór przepisu                        |
| PWA z HTTPS w VPN                                                      | Planowane, dziś brak manifestu i service workera                         | Średnia: ikona na ekranie telefonu, warunek trybu offline |
| Tryb offline dla zapisanego tygodnia z synchronizacją                  | Zakres do ustalenia, potrzebny ADR                                       | Wysoka w kuchni i sklepie ze słabym zasięgiem             |
| Lista zakupów z planu                                                  | Planowane, po MVP                                                        | Wysoka: zakupy na tydzień wprost z planu                  |
| Masowa podmiana archiwalnego produktu w przepisach                     | Planowane                                                                | Dla admina wysoka przy rosnącym katalogu                  |
| Testy automatyczne domeny (Vitest)                                     | Planowane, po MVP                                                        | Pośrednia: mniej błędów w przeliczeniach                  |
| Logowanie i konta                                                      | Bez terminu; osobna decyzja, profil może stać się kontem                 | Warunek udostępnienia poza dom                            |
| Ulubione, notatka i ocena przepisu                                     | Planowane „później”, dane użytkownika na później                         | Średnia: personalizacja wyboru                            |
| Usuwanie profilu razem z jego planami, z potwierdzeniem                | Planowane, po MVP                                                        | Niska: porządek po domowniku, który przestał korzystać    |
| Oznaczenie na liście przepisów z zamiennikiem odbiegającym kalorycznie | Planowane, po MVP                                                        | Dla admina średnia: łatwiej znaleźć przepisy do poprawy   |
| Unikalność nazwy profilu bez względu na wielkość liter w bazie         | Dług po review                                                           | Niska                                                     |
| Strona `/komponenty` jako osobna aplikacja Storybook                   | Planowane (`tasks/ui-backlog.md`)                                        | Brak dla użytkownika, wygoda pracy nad UI                 |
| Lint kierunku zależności wewnątrz `packages/core` i `packages/domain`  | Planowane                                                                | Pośrednia: pilnowanie architektury                        |
| Własny generator changelogu bez skrótu commita i z polskimi nagłówkami | Odroczone, tylko jeśli zacznie przeszkadzać (ADR 006)                    | Niska: kosmetyka wpisów                                   |
