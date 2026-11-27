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
- Server Actions: `apps/*/src/features/<obszar>/actions.ts` (TODO: potwierdzić przy pierwszym formularzu).

## UI

- Wygląd tylko z `@sano/ui` (ADR 003): tokeny (`text-ink`, `bg-paper`, `border-line`…), nigdy surowe kolory ani domyślna paleta Tailwinda.
- Liczby z jednostkami tylko przez `@sano/core/format` (Intl pl-PL, twarda spacja przed jednostką).
- Struktura zamiast dekoracji: wiersze oddzielone liniami zamiast kart, bez cieni i gradientów, nagłówki bez wersalików. Numeracja tylko dla prawdziwych sekwencji (`MarginList`).
- Dostępność: `<main id={MAIN_CONTENT_ID}>` na każdej stronie, `aria-labelledby` tylko z id bez spacji (UUID), etykiety ładowania kończą się „…”, cele dotyku min. 44 px.
- `suppressHydrationWarning` tylko na `<html>` (atrybuty dopisywane przez rozszerzenia przeglądarki). Nigdzie indziej bez uzasadnienia.
- Teksty: zdanie zaczyna się wielką literą, reszta małymi (polska konwencja, nie Title Case). Pusty stan mówi, co zrobić dalej.
- Przegląd UI: skill `web-design-guidelines` + zrzut z headless Chromium.

## Obsługa błędów

- Use case'y: `NotFoundError` (UI → `notFound()`), `DomainError` (reguła), `ZodError` (złe wejście).
- Server Actions zwracają wynik `{ ok: true, data } | { ok: false, error }` zamiast rzucać do klienta (TODO: potwierdzić przy pierwszym formularzu).

## Testy

- MVP bez testów automatycznych. Weryfikacja ręczna: skrypt w scratchpadzie (use case, formatery), uruchomiona aplikacja, zrzut ekranu.
- Po MVP: Vitest, zaczynając od `packages/domain` (przykłady liczbowe przeliczeń: 2 → 4 porcje, zamiennik o innej wadze).

## Commity i branche

- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `style:` (z opcjonalnym zakresem, np. `feat(ui):`). Opis po angielsku, szczegóły w treści.
- Formatowanie całego repo w osobnym commicie `style:`, nie razem ze zmianami treści.
- Commit tylko na prośbę.
