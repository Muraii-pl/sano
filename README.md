# Sano

Planowanie posiłków na cały dzień i tydzień, z kaloriami i makroskładnikami liczonymi z gramatur przepisów.

Domownicy mają profile z celem kcal i stałym układem posiłków (np. śniadanie, obiad, kolacja). Do każdego posiłku wybierają przepis z przypisanej grupy, a aplikacja liczy makro dnia, pokazuje, ile zjedzono i zaplanowano na tle celu, a przy gotowaniu przelicza gramy składników i miary domowe na dowolną liczbę porcji. Przepisy, produkty i grupy prowadzi się w osobnym panelu admina.

<p>
  <img src="docs/readme/plan-dnia.png" alt="Plan dnia: tydzień, podsumowanie kalorii i makro, karta śniadania" width="260">
  <img src="docs/readme/przepis.png" alt="Ekran przepisu: zdjęcie potrawy, czas, makro na porcję" width="260">
</p>
<img src="docs/readme/admin-przepisy.png" alt="Panel admina: lista przepisów z miniaturami, statusem, grupami i makro" width="800">

## Co potrafi

**Aplikacja użytkownika** (`apps/web`, mobile-first, instalowana jako PWA):

- profile domowników z celem kcal i szablonem posiłków (pora, grupa przepisów);
- tydzień pon–nd z kalendarzem i plan wybranego dnia: wybór przepisu do posiłku tylko z jego grupy, stany Zjedzony / Pomiń z cofnięciem;
- podsumowanie dnia: spożyte i zaplanowane kalorie na tle celu, tabela makroskładników;
- lista zakupów z planu: wybrane dni, suma składników po produktach, porcje do kupienia osobno dla każdego przepisu, odhaczanie i udostępnianie innemu domownikowi ze zmianami na żywo;
- ekran przepisu: zdjęcie, składniki w gramach i miarach domowych przeliczane na wybraną liczbę porcji, zamienniki składników (podgląd), kroki, wskazówki;
- instalacja na ekranie początkowym telefonu i strona „Brak połączenia” bez sieci.

**Panel admina** (`apps/admin`):

- produkty z makro na 100 g, miarami domowymi ze słownika i cyklem życia (szkic, opublikowany, archiwalny), z ostrzeżeniem, gdy kalorie nie zgadzają się z makro;
- przepisy ze składnikami, zamiennikami, krokami i zdjęciem potrawy, z makro na porcję liczonym na żywo;
- grupy przepisów (etykiety, przepis może mieć kilka) i ustawienia progów ostrzeżeń.

## Stack

| Obszar       | Technologia                                                                     |
| ------------ | ------------------------------------------------------------------------------- |
| Aplikacje    | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript |
| Wygląd       | Tailwind CSS 4, własny theme „Zeszyt w kratkę” we wspólnym pakiecie `ui`        |
| Dane         | PostgreSQL 18, Prisma 7 (adapter `pg`)                                          |
| Zdjęcia      | Garage (magazyn zgodny z S3), warianty WebP tworzone przy uploadzie (`sharp`)   |
| Monorepo     | pnpm 12 (workspaces), Node 24, Changesets (wersje i changelog aplikacji)        |
| Jakość       | ESLint, Prettier, Sheriff (granice modułów), TypeScript strict                  |
| Uruchomienie | Docker Compose na własnym serwerze, HTTPS w VPN przez `tailscale serve`         |

## Architektura w skrócie

```
apps/web        aplikacja użytkownika (port 7410), woła tylko getWebCore()
apps/admin      panel admina (port 7411), woła tylko getAdminCore()
packages/core   use case'y w kontekstach (katalog, przepisy, planowanie, ustawienia), repozytoria Prisma
packages/domain czysta domena: encje, value objects, przeliczanie porcji i makro, porty repozytoriów
packages/db     schemat Prisma, migracje, seed
packages/ui     theme, fonty, komponenty (przyciski, listy wyboru, zdjęcie potrawy)
```

- Bez osobnego backendu: dane czytają Server Components, a zapisują Server Actions, zawsze przez fasadę `core` właściwą dla aplikacji (web nie ma dostępu do operacji admina).
- Zależności idą w kierunku `apps → core → domain`, a granice pilnuje lint (`no-restricted-imports` między pakietami, Sheriff wewnątrz nich).
- Gramy są jedynym źródłem prawdy. Miary domowe (sztuka, łyżka, szklanka) to tylko prezentacja, a logika przeliczeń jest wyłącznie w `packages/domain`.

Szczegóły: [docs/architecture.md](docs/architecture.md), decyzje z uzasadnieniem: [docs/decisions/](docs/decisions/).

## Uruchomienie lokalne

Wymagania: Node 24 (`.nvmrc`), pnpm 12, Docker z Compose.

```bash
pnpm install
cp .env.example .env   # uzupełnij wartości według komentarzy w pliku
pnpm db:up             # Postgres (127.0.0.1:7432) i Garage; brakujące sekrety magazynu dopisuje do .env
pnpm db:deploy         # migracje
pnpm db:seed           # przykładowe dane (czyści bazę i wstawia od nowa)
pnpm dev               # web: http://localhost:7410, admin: http://localhost:7411
```

Całość w Dockerze (baza, magazyn zdjęć, migracje, web i admin):

```bash
pnpm docker:up         # docker compose up -d --build, z wersjami aplikacji w etykietach obrazów
pnpm https:serve       # opcjonalnie: HTTPS w tailnecie (web :443, admin :8443), wymagane do PWA na telefonie
```

Panel admina nie ma logowania (MVP): wystawiaj go tylko w VPN.

## Komendy

| Komenda                                    | Co robi                                                      |
| ------------------------------------------ | ------------------------------------------------------------ |
| `pnpm dev`                                 | web i admin w trybie deweloperskim                           |
| `pnpm build`                               | build obu aplikacji                                          |
| `pnpm lint`                                | ESLint we wszystkich pakietach (z granicami modułów)         |
| `pnpm typecheck`                           | TypeScript we wszystkich pakietach                           |
| `pnpm format` / `pnpm format:check`        | Prettier                                                     |
| `pnpm db:migrate --name <opis>`            | nowa migracja po zmianie schematu (potem `pnpm db:generate`) |
| `pnpm pwa:icons`                           | ikony aplikacji z `apps/*/src/app/icon.svg`                  |
| `pnpm changeset add --minor @sano/web -m…` | wpis do changelogu dla zmiany widocznej dla użytkownika      |
| `pnpm release:version` / `release:tag`     | wydanie: podbicie wersji i `CHANGELOG.md`, potem tagi git    |

Testów automatycznych w MVP nie ma (świadoma decyzja): zmiany sprawdza się lint, typecheck i ręcznie, w działającej aplikacji. Testy domeny dojdą po MVP.

## Dokumentacja

- [CLAUDE.md](CLAUDE.md): zasady projektu, stack, komendy i workflow (także dla agentów AI); zasady pakietów w ich własnych `CLAUDE.md`.
- [docs/architecture.md](docs/architecture.md): moduły, model domeny, przeliczanie porcji, przepływ danych, wdrożenie.
- [docs/conventions.md](docs/conventions.md): konwencje kodu, commitów i wydań.
- [docs/decisions/](docs/decisions/): ADR, m.in. stack, wdrożenie w Dockerze, theme, fasady core, profile i planowanie, wersjonowanie, granice modułów, zdjęcia, PWA i HTTPS, lista zakupów.
- [docs/learning/](docs/learning/README.md): opis aplikacji od strony biznesu i funkcji, z decyzjami, słownikiem i pytaniami na rozmowę.
- `apps/web/CHANGELOG.md`, `apps/admin/CHANGELOG.md`: historia wersji aplikacji.

## Status

MVP działające na domowym serwerze (Docker Compose, dostęp przez Tailscale). Następne w kolejce: tryb offline zapisanego tygodnia z synchronizacją. Bieżące zadania: [tasks/todo.md](tasks/todo.md).

Projekt powstaje z asystentem AI (Claude Code): instrukcje dla agentów są w plikach `CLAUDE.md`, plan i notatki z sesji w `tasks/`, a review i opisy do nauki robią wyspecjalizowane subagenty.

## Licencja

Kod własnościowy, wszelkie prawa zastrzeżone. Szczegóły w [LICENSE](LICENSE).
