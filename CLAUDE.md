# Sano

Aplikacja do planowania posiłków na cały dzień. Użytkownik ustala, ile posiłków chce zjeść w ciągu dnia, a potem do każdego z nich wybiera przepis z puli. Dla każdego posiłku ustawia liczbę porcji i aplikacja przelicza wtedy gramatury składników oraz makroskładniki. Każdy składnik może mieć zamienniki, ale tylko do podglądu: użytkownik ich nie wybiera, a przeliczają się na porcje tak samo jak składniki. Każdy przepis należy do grupy.

Inspiracja UX: aplikacja Respo (zrzuty w `docs/reference/screens/`). Bierzemy z niej tylko przepływ i układ ekranów. **Nie kopiujemy** marki, grafik, zdjęć ani treści przepisów.

## Stack
- Monorepo, jeden stack: **Next.js (App Router) + TypeScript**, bez osobnego backendu:
  - `apps/web`: Next.js, aplikacja użytkownika (PWA), mobile-first
  - `apps/admin`: Next.js, panel do dodawania i edycji przepisów (MVP bez logowania)
  - `packages/db`: schemat bazy, migracje i klient ORM, wspólne dla obu aplikacji
  - `packages/domain`: czysta logika domenowa (przeliczanie porcji, makro, zamienniki)
- Baza: PostgreSQL
- Menedżer pakietów: pnpm (workspaces). Nie używaj npm ani yarn. Turborepo: TODO (opcjonalnie)
- ORM: Prisma (schemat i migracje w `packages/db`)
- Style: Tailwind CSS
- Uruchomienie: Docker Compose (postgres, web, admin) na lokalnym serwerze, dostęp tylko po VPN. Patrz docs/decisions/002-docker-deployment.md

## Komendy
Projekty nie są jeszcze wygenerowane. Komendy uzupełnij po scaffoldzie, biorąc je z `package.json`. Nie zgaduj.
- Instalacja: `TODO`
- Uruchomienie lokalne (web + admin + baza): `TODO` (docker compose)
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
- Nie zmieniaj schematu bazy bez pytania. Każda zmiana schematu idzie przez migrację w `packages/db`.
- Dostęp do bazy tylko po stronie serwera: Server Components, Server Actions i Route Handlers. Nigdy w komponentach klienckich.
- Gramatury trzymamy w gramach jako źródło prawdy. Miary domowe (sztuka, łyżeczka, szklanka) to tylko prezentacja, patrz docs/architecture.md#przeliczanie-porcji.
- Logika przeliczeń jest tylko w `packages/domain`. Nie duplikuj jej w aplikacjach.
- Nie commituj i nie pushuj bez wyraźnej prośby.
- Nie czytaj i nie wklejaj zawartości `.env*`. Konfiguracja przez zmienne środowiskowe, wzór w `.env.example`.
- Admin nie ma autoryzacji (MVP). Nie wystawiaj go publicznie, ma być osiągalny tylko przez VPN.

## Kontekst
- Architektura i model domeny: docs/architecture.md
- Konwencje: docs/conventions.md
- Decyzje (dlaczego tak): docs/decisions/
- Referencje UX (zrzuty ekranów): docs/reference/
- Zasady aplikacji użytkownika: apps/web/CLAUDE.md
- Zasady panelu admina: apps/admin/CLAUDE.md
- Zasady bazy i migracji: packages/db/CLAUDE.md
- Pułapki z poprzednich sesji: tasks/lessons.md
