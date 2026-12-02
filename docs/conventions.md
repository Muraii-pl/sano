# Konwencje

Wpisuj tylko to, co faktycznie obowiązuje.

## Styl kodu

- TypeScript w trybie `strict` we wszystkich pakietach (wspólny `tsconfig.base.json`, w tym `noUncheckedIndexedAccess`).
- Formatowanie: prettier (`.prettierrc.json` w roocie, z pluginem sortującym klasy Tailwinda), uruchamiany automatycznie przez hook Claude Code po każdej edycji. Lint: `eslint-config-next` w aplikacjach.
- DDD i Clean Code: zależności apps → core → domain (core → db). Reguły biznesowe tylko w `packages/domain`.

## Nazewnictwo

- Kod (identyfikatory, nazwy plików) po angielsku. Teksty UI i adresy URL widoczne dla użytkownika po polsku.
- Encje domenowe: nazwy jak w docs/architecture.md (Recipe, Product, RecipeIngredient, IngredientSubstitute, RecipeGroup, DayPlan, MealSlot).
- Pliki: `kebab-case.ts(x)`.

## Struktura plików

- `apps/*/src/app/`: tylko trasy (page, layout, not-found). Komponenty i ładowanie danych w `apps/*/src/features/<obszar>/`.
- `packages/core/src/application/<kontekst>/`: use case'y; `infrastructure/prisma/`: repozytoria i mappery.
- `packages/domain/src/<kontekst>/`: encje, value objects, serwisy, porty.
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

## Commity i branche

- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `style:` (z opcjonalnym zakresem, np. `feat(ui):`). Opis po angielsku, szczegóły w treści.
- Formatowanie całego repo w osobnym commicie `style:`, nie razem ze zmianami treści.
- Commit tylko na prośbę.
