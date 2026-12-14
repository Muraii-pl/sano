# Sano

Aplikacja do planowania posiłków na cały dzień. Użytkownik ustala, ile posiłków chce zjeść w ciągu dnia, a potem do każdego z nich wybiera przepis z puli. Posiłek w planie to zawsze 1 porcja przepisu: z niej liczą się makroskładniki dnia. Liczbę porcji ustawia się tylko na ekranie przepisu, żeby policzyć, ile składników przygotować; aplikacja przelicza wtedy gramatury składników oraz makroskładniki. Każdy składnik może mieć zamienniki, ale tylko do podglądu: użytkownik ich nie wybiera, a przeliczają się na porcje tak samo jak składniki. Każdy przepis należy do grupy.

Inspiracja UX: aplikacja Respo (zrzuty w `docs/reference/screens/`). Bierzemy z niej tylko przepływ i układ ekranów. **Nie kopiujemy** marki, grafik, zdjęć ani treści przepisów.

## Stack

- Monorepo, jeden stack: **Next.js 16 (App Router, Cache Components) + TypeScript**, bez osobnego backendu:
  - `apps/web` (port 7410): aplikacja użytkownika (PWA), mobile-first
  - `apps/admin` (port 7411): panel do dodawania i edycji przepisów (MVP bez logowania)
  - `packages/core`: wspólny backend, czyli use case'y (application) w modułach kontekstów i repozytoria Prisma (infrastructure). Web woła tylko `getWebCore()` z `@sano/core/web`, admin tylko `getAdminCore()` z `@sano/core/admin` (ADR 004).
  - `packages/domain`: czysta domena DDD (encje, value objects, serwisy, porty repozytoriów)
  - `packages/db`: schemat Prisma, migracje, klient, seed
  - `packages/ui`: wspólny theme „Zeszyt w kratkę” (tokeny Tailwind 4, fonty, komponenty). Patrz ADR 003
- Baza: PostgreSQL 18. ORM: Prisma 7 (adapter `pg`). Style: Tailwind CSS 4.
- Menedżer pakietów: pnpm 12 (workspaces). Nie używaj npm ani yarn. Node 24.
- Uruchomienie: Docker Compose (postgres, migrate, web, admin) na lokalnym serwerze, dostęp tylko po VPN (Tailscale). HTTPS przez `tailscale serve` na hoście: web `https://<host>.ts.net/`, admin `:8443`. Patrz docs/decisions/002-docker-deployment.md i 009-pwa-https.md. Lista zakupów odświeża się na żywo przez SSE i Postgres `LISTEN/NOTIFY` (ADR 010)
- Next.js 16 różni się od tego, co znasz. Przed pisaniem kodu w aplikacjach czytaj `apps/*/AGENTS.md` i dokumentację w `apps/web/node_modules/next/dist/docs/`.

## Komendy

Wszystkie z roota repo. Wymagają `.env`, którego wzór jest w `.env.example`.

- Instalacja: `pnpm install`
- Baza do developmentu: `pnpm db:up` (Postgres na 127.0.0.1:7432)
- Uruchomienie lokalne (web + admin): `pnpm dev`. Jedna aplikacja: `pnpm --filter @sano/web dev`
- Całość w Dockerze: `pnpm docker:up` (to samo co `docker compose up -d --build`, ale z wersjami aplikacji w etykietach obrazów)
- HTTPS w tailnecie: `pnpm https:serve` (wyłączenie: `pnpm https:serve off`, ADR 009)
- Ikony po zmianie `apps/*/src/app/icon.svg`: `pnpm pwa:icons` (wynik commitujemy)
- Lint: `pnpm lint`
- Typecheck: `pnpm typecheck` (w aplikacjach `next typegen && tsc`)
- Format: `pnpm format` / `pnpm format:check`
- Build: `pnpm build`
- Migracja po zmianie schematu: `pnpm db:migrate --name <opis>`, potem `pnpm db:generate`. Prisma 7 nie generuje klienta przy migracji.
- Seed danych przykładowych: `pnpm db:seed` (czyści i wstawia od nowa)
- Testy: brak w MVP (decyzja świadoma, patrz Zasady)
- Wersje (ADR 006): `pnpm release:status` (czy są changesety), `pnpm release:version` (podbicie wersji i `CHANGELOG.md`), `pnpm release:tag` (tagi git po commicie wydania). Nowy wpis bez pytań: `pnpm changeset add --minor @sano/web -m "Zdanie po polsku."` (zasady w docs/conventions.md#wersje-i-changelog)

## Workflow

1. Zadanie dłuższe niż ~3 kroki → najpierw plan w `tasks/todo.md` (komenda `/plan`), czekaj na akceptację.
2. Pracuj krok po kroku: po każdym kroku pokaż wynik weryfikacji i czekaj na akceptację przed następnym.
3. Krok jest skończony, gdy lint i typecheck przechodzą, a zmiana jest sprawdzona w działaniu (np. uruchomiona strona, wywołany use case). Pokaż wynik.
4. Po każdym skończonym kroku odhacz go w `tasks/todo.md` i dopisz, co zrobiono i jak sprawdzono. Plik ma wystarczyć do kontynuacji po `/clear`, bez historii rozmowy. Użytkownik może wtedy zrobić `/clear`, np. przy zmianie tematu albo długiej rozmowie.
5. Po każdej korekcie użytkownika dopisz regułę do `tasks/lessons.md`.
6. Na początku sesji (także po `/clear`) przeczytaj `tasks/lessons.md` i sekcje „W toku” w `tasks/todo.md`, a potem kontynuuj od pierwszego nieodhaczonego kroku.
7. Zmiana widoczna dla użytkownika web lub admina → changeset dla tej aplikacji (`pnpm changeset add --minor|--patch @sano/web -m "…"`, nie dla `packages/*`), patrz docs/conventions.md#wersje-i-changelog.
8. Po implementacji: `/review` (subagent `reviewer`).
9. Po review: `/opisy` (subagenty `business-analyst`, potem `functional-analyst`, po kolei, bo piszą do tych samych plików), żeby `docs/learning/` opisywało aktualny stan aplikacji. Opis poprawia się w miejscu, bez sekcji z historią zmian. Funkcjonalność nie jest skończona bez tego kroku.

## Zasady

- MVP bez testów automatycznych. Weryfikuj ręcznie (skrypt w scratchpadzie, uruchomiona aplikacja). Testy dla `packages/domain` dojdą po MVP.
- Architektura DDD i Clean Code: domena nie zależy od bazy ani frameworka, a aplikacje nie importują `@sano/db` bezpośrednio. Zależności idą w kierunku apps → core → domain (core → db). Aplikacja korzysta tylko ze swojej fasady. Granice pilnuje `pnpm lint`: między pakietami `no-restricted-imports`, a warstwy core i konteksty wewnątrz pakietów Sheriff (`sheriff.config.ts`, ADR 007).
- Nie zmieniaj schematu bazy bez pytania. Każda zmiana schematu idzie przez nową migrację. Nie edytuj zastosowanych migracji.
- Dostęp do bazy tylko po stronie serwera: Server Components, Server Actions i Route Handlers. Komponenty czytające bazę wołają `await connection()` i są w `<Suspense>`.
- Gramatury trzymamy w gramach jako źródło prawdy. Miary domowe (sztuka, łyżeczka, szklanka) to tylko prezentacja, patrz docs/architecture.md#przeliczanie-porcji.
- Logika przeliczeń jest tylko w `packages/domain`, a zaokrąglenia tylko w `@sano/core/format`. Nie duplikuj ich w aplikacjach.
- Nie commituj i nie pushuj bez wyraźnej prośby.
- Nie czytaj i nie wklejaj zawartości `.env*`. Konfiguracja przez zmienne środowiskowe, wzór w `.env.example`. Ustawienia zmieniane przez admina trzymamy w bazie.
- Admin nie ma autoryzacji (MVP). Nie wystawiaj go publicznie, ma być osiągalny tylko przez VPN.
- Po edycji plików hook formatuje je prettierem (`scripts/hooks/format-edited-file.sh`).

## Kontekst

- Architektura i model domeny: docs/architecture.md
- Konwencje: docs/conventions.md
- Decyzje (dlaczego tak): docs/decisions/
- Referencje UX (zrzuty ekranów): docs/reference/
- Opis aplikacji do nauki (biznes i funkcje, według kontekstów): docs/learning/README.md
- Zasady aplikacji użytkownika: apps/web/CLAUDE.md
- Zasady panelu admina: apps/admin/CLAUDE.md
- Zasady backendu (use case'y): packages/core/CLAUDE.md
- Zasady domeny: packages/domain/CLAUDE.md
- Zasady bazy i migracji: packages/db/CLAUDE.md
- Zasady UI (theme, komponenty): packages/ui/CLAUDE.md
- Pułapki z poprzednich sesji: tasks/lessons.md
