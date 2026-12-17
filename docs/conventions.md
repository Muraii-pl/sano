# Konwencje

Wpisuj tylko to, co faktycznie obowiązuje.

## Styl kodu

- TypeScript w trybie `strict` we wszystkich pakietach (wspólny `tsconfig.base.json`, w tym `noUncheckedIndexedAccess`).
- Formatowanie: prettier (`.prettierrc.json` w roocie, z pluginem sortującym klasy Tailwinda), uruchamiany automatycznie przez hook Claude Code po każdej edycji. Lint: `eslint-config-next` w aplikacjach i `packages/ui`, typescript-eslint w `packages/core` i `packages/domain`. Granice modułów: Sheriff (`sheriff.config.ts` w korzeniu) wewnątrz pakietów i `no-restricted-imports` między pakietami (ADR 007). Nowa zależność między modułami to wpis w `sheriff.config.ts` z komentarzem, nie wyłączenie reguły w kodzie.
- DDD i Clean Code: zależności apps → core → domain (core → db). Reguły biznesowe tylko w `packages/domain`.

## Nazewnictwo

- Kod (identyfikatory, nazwy plików) po angielsku. Teksty UI i adresy URL widoczne dla użytkownika po polsku.
- Encje domenowe: nazwy jak w docs/architecture.md (Recipe, Product, RecipeIngredient, IngredientSubstitute, RecipeGroup, DayPlan, MealSlot).
- Pliki: `kebab-case.ts(x)`.

## Struktura plików

- `apps/*/src/app/`: tylko trasy (page, layout, not-found). Komponenty i ładowanie danych w `apps/*/src/features/<obszar>/`.
- `packages/core/src/application/<kontekst>/`: use case'y; `infrastructure/prisma/`: repozytoria i mappery.
- `packages/domain/src/<kontekst>/`: encje, value objects, serwisy, porty.
- `apps/*/next.config.ts`: tylko różnice aplikacji. Część wspólna (`.env` z roota, `APP_VERSION`, standalone, Cache Components, Turbopack z Tailwind) jest w `scripts/next-config-base.ts`. Ten plik nie importuje `next` ani `@next/env`, bo pnpm nie udostępnia ich w roocie, więc `loadEnvConfig` przekazuje aplikacja.
- Server Actions: `apps/*/src/features/<obszar>/actions.ts`. Wspólne elementy formularzy: stan `FormState`, pola i hooki w `@sano/ui` (`@sano/ui/form-hooks`), mapowanie błędów use case'a na stan (`toFormError`) w `apps/*/src/features/forms/action-result.ts`.

## UI

- Wygląd tylko z `@sano/ui` (ADR 003): tokeny (`text-ink`, `bg-paper`, `border-line`…), nigdy surowe kolory ani domyślna paleta Tailwinda.
- Liczby z jednostkami tylko przez `@sano/core/format` (Intl pl-PL, twarda spacja przed jednostką).
- Struktura zamiast dekoracji: wiersze oddzielone liniami zamiast kart, bez cieni i gradientów, nagłówki bez wersalików. Numeracja tylko dla prawdziwych sekwencji (`MarginList`).
- Dostępność: `<main id={MAIN_CONTENT_ID}>` na każdej stronie, `aria-labelledby` tylko z id bez spacji (UUID), etykiety ładowania kończą się „…”, cele dotyku min. 44 px. Wyjątek: admin (desktop-first, mysz) używa też `size: "sm"` i pól `min-h-9` (36 px). Szkielet ładowania: `role="status"` z tekstem `sr-only` („Wczytywanie…”), nie `aria-label` na zwykłym `div`.
- `suppressHydrationWarning` tylko na `<html>` (atrybuty dopisywane przez rozszerzenia przeglądarki). Nigdzie indziej bez uzasadnienia.
- Teksty: zdanie zaczyna się wielką literą, reszta małymi (polska konwencja, nie Title Case). Pusty stan mówi, co zrobić dalej.
- Przegląd UI: skill `web-design-guidelines` + zrzut z headless Chromium.

## Obsługa błędów

- Use case'y: `NotFoundError` (UI → `notFound()`), `DomainError` (reguła), `ZodError` (złe wejście).
- Use case'y dodatkowo: `ConflictError` (np. zajęta nazwa, z polem formularza w `field`) i `ValidationError` (reguła domeny przypisana do pól, np. `ingredients.2.measureId`, w `fieldErrors`).
- Server Actions (potwierdzone przy formularzu produktu, 2026-11-30):
  - zwracają `FormState` (`@sano/ui`, `packages/ui/src/forms/form-state.ts`): `idle`, `saved` z komunikatem albo `error` z komunikatem i `fieldErrors` (klucz = ścieżka pola z zod, np. `measures.0.grams`); złych danych nie rzucają do klienta;
  - błąd use case'a → stan przez `toFormError`: `ZodError`, `ValidationError` i `ConflictError` do pól, `DomainError` nad formularz, `NotFoundError` → `notFound()`, reszta leci dalej (awaria);
  - FormData przekazują jako tekst, a liczby z przecinkiem („2,5”) parsuje schemat zod w use case'ie (`form-input.ts`), nie aplikacja;
  - po zapisie `refresh()` (dane czytane przez `connection()` odświeżają się na tej samej stronie) albo `redirect()` poza `try`;
  - kilka operacji jednego obiektu (np. publikuj / archiwizuj / usuń) to jedna akcja z polem `op`, żeby `useActionState` miał jeden stan i komunikat był z ostatniej operacji.
- Formularze w kliencie: `useActionState`, `noValidate` (komunikaty tylko z serwera, po polsku), pola kontrolowane (React 19 czyści niekontrolowane pola po akcji, a po błędzie wpisane wartości muszą zostać). Potwierdzenie nieodwracalnej operacji przez `<details>` z opisem skutków, bez okien dialogowych.

## Testy

- MVP bez testów automatycznych. Weryfikacja ręczna: skrypt w scratchpadzie (use case, formatery), uruchomiona aplikacja, zrzut ekranu.
- Po MVP: Vitest, zaczynając od `packages/domain` (przykłady liczbowe przeliczeń: 2 → 4 porcje, zamiennik o innej wadze).

## Wersje i changelog

Każda aplikacja (`@sano/web`, `@sano/admin`) ma własną wersję SemVer i `CHANGELOG.md` (ADR 006).

- Zmiana widoczna dla użytkownika → changeset w tym samym commicie co zmiana: aplikacje i poziom plus jedno zdanie po polsku dla użytkownika. Najprościej bez pytań (agent też tak robi): `pnpm changeset add --minor @sano/web -m "Lista zakupów z planu tygodnia."` (kilka aplikacji: `--minor @sano/web --patch @sano/admin`). Polecenie odrzuca nazwy z `packages/*`. Powstaje plik `.changeset/<losowa-nazwa>.md`, który można też napisać ręcznie:

  ```md
  ---
  "@sano/web": minor
  ---

  Lista zakupów z planu tygodnia.
  ```

- Poziom (do 1.0 zostajemy na `0.x`, `major` nie używamy):
  - `minor`: nowa funkcja widoczna dla użytkownika;
  - `patch`: poprawka błędu, drobna zmiana wyglądu;
  - refaktor bez zmiany zachowania: bez changesetu (`pnpm changeset add --empty`, jeśli `release:status` się upomina).
- Frontmatter wymienia tylko `@sano/web` i/lub `@sano/admin`, nigdy `packages/*`: ręczny plik tylko z `@sano/core` po cichu niczego nie wydaje, a aplikacja razem z pakietem w jednym pliku wywraca `release:status` i `release:version`. Zmiana w `core`, `domain` albo `ui` → changeset dla aplikacji, na które wpływa (czasem obu).
- Po `git add`, przed commitem: `pnpm release:status`. Kod 1 znaczy, że `apps/*` zmieniły się względem `master` bez changesetu (przypomnienie, nie awaria). Status porównuje śledzone pliki z `master`, więc nie wyłapie: nowych plików przed `git add`, zmian tylko w `packages/*` ani niczego po commicie na `master`. O changeset w tych przypadkach trzeba zadbać samemu.
- Wydanie: `pnpm release:version` (podbija wersje, dopisuje `CHANGELOG.md`, usuwa zużyte changesety) → przegląd changelogu → commit `chore: release` → `pnpm release:tag`. Wersji w `package.json` nie zmieniamy ręcznie. Działający `pnpm dev` pokazuje starą wersję do restartu (zmiana `package.json` go nie przeładowuje).
- Wpisy generuje domyślny format Changesets: angielskie nagłówki (`### Minor Changes`) i skrót commita changesetu przed zdaniem (ADR 006).
- Wdrożenie z wersją w etykiecie obrazu: `pnpm docker:up` (zwykłe `docker compose up --build` daje `unknown`).

## Commity i branche

- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `style:` (z opcjonalnym zakresem, np. `feat(ui):`). Opis po angielsku, szczegóły w treści.
- Formatowanie całego repo w osobnym commicie `style:`, nie razem ze zmianami treści.
- Commit tylko na prośbę.
