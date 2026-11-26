# Sano

Aplikacja do planowania posiłków na cały dzień. Użytkownik ustala, ile posiłków chce zjeść w ciągu dnia, a potem do każdego z nich wybiera przepis z puli. Dla każdego posiłku ustawia liczbę porcji i aplikacja przelicza wtedy gramatury składników oraz makroskładniki.

Inspiracja UX: aplikacja Respo (zrzuty w `docs/reference/screens/`). Bierzemy z niej tylko przepływ i układ ekranów. **Nie kopiujemy** marki, grafik, zdjęć ani treści przepisów.

## Stack
- Monorepo: `apps/api` (NestJS, TypeScript), `apps/web` (React, PWA)
- Baza: PostgreSQL
- Menedżer pakietów / narzędzie monorepo: TODO (npm workspaces / pnpm / Nx), patrz docs/decisions/001-stack.md
- ORM: TODO (Prisma / TypeORM / Drizzle)

## Komendy
Projekty nie są jeszcze wygenerowane. Komendy uzupełnij po scaffoldzie, biorąc je z `package.json`. Nie zgaduj.
- Instalacja: `TODO`
- Uruchomienie lokalne (api + web + baza): `TODO`
- Testy (wszystkie): `TODO`
- Test pojedynczego pliku: `TODO`
- Lint: `TODO`
- Typecheck: `TODO`
- Format: `TODO`
- Migracje bazy: `TODO`

## Workflow
1. Zadanie dłuższe niż ~3 kroki → najpierw plan w `tasks/todo.md` (komenda `/plan`), czekaj na akceptację.
2. Implementuj małymi krokami i odhaczaj postęp w `tasks/todo.md`.
3. Zadanie jest skończone dopiero, gdy testy, lint i typecheck przechodzą. Pokaż wynik.
4. Po każdej korekcie użytkownika dopisz regułę do `tasks/lessons.md`.
5. Na początku sesji przeczytaj `tasks/lessons.md`.
6. Po implementacji: `/review` (subagent `reviewer`).

## Zasady
- Nowa logika = nowy lub zaktualizowany test. Szczególnie przeliczanie porcji i makro.
- Nie wyłączaj ani nie usuwaj testów, żeby przeszły.
- Nie zmieniaj kontraktu API ani schematu bazy bez pytania. Każda zmiana schematu idzie przez migrację.
- Gramatury trzymamy w gramach jako źródło prawdy. Miary domowe (sztuka, łyżeczka, szklanka) to tylko prezentacja, patrz docs/architecture.md#przeliczanie-porcji.
- Logika przeliczeń (porcje, makro, zamienniki) ma być w jednym, współdzielonym miejscu. Nie duplikuj jej w API i we froncie.
- Nie commituj i nie pushuj bez wyraźnej prośby.
- Nie czytaj i nie wklejaj zawartości `.env*`.

## Kontekst
- Architektura i model domeny: docs/architecture.md
- Konwencje: docs/conventions.md
- Decyzje (dlaczego tak): docs/decisions/
- Referencje UX (zrzuty ekranów): docs/reference/
- Zasady backendu: apps/api/CLAUDE.md
- Zasady frontendu: apps/web/CLAUDE.md
- Pułapki z poprzednich sesji: tasks/lessons.md
