# Lessons learned

Zasady wpisu: jedna reguła = 1–2 zdania, forma "rób / nie rób X, bo Y", data na końcu.
Co jakiś czas przeglądaj: stałe reguły przenoś do docs/conventions.md lub CLAUDE.md;
krytyczne zamieniaj w hook/test/regułę lintera; nieaktualne usuwaj.

## Testy

## Architektura / API

- Zamienniki składników są tylko do podglądu: nie dodawaj ich wyboru ani zapisu w planie dnia. Przeliczaj je na porcje tak samo jak składniki, bo tak zdecydował właściciel produktu (2026-11-26).

## Narzędzia i środowisko

- Tailwind 4: nie nazywaj własnych `@utility` tak samo jak klasy generowane z tokenów (np. `bg-grid` przy tokenie `--color-grid`), bo token wygrywa po cichu. Używaj prefiksu, np. `notebook-grid` (2026-11-26).
- Next 16 dev (Turbopack): jeśli zmiany w `globals.css` nie są widoczne, usuń `apps/<app>/.next/dev` i zrestartuj dev. Cache potrafi podawać stary CSS (2026-11-26).
- Prisma 7: `migrate dev` nie generuje klienta ani nie uruchamia seeda. Po zmianie schematu odpal `pnpm db:generate` i `pnpm db:seed` z roota repo (2026-11-26).

## Workflow
