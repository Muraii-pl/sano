# Konwencje

Uzupełniaj po scaffoldzie projektów. Wpisuj tylko to, co faktycznie obowiązuje.

## Styl kodu

- TypeScript w trybie `strict` w obu aplikacjach.
- Formatowanie i lint: TODO (prettier + eslint?), konfiguracja wspólna w root.

## Nazewnictwo

- Kod (identyfikatory, nazwy plików) po angielsku. Teksty UI po polsku.
- Encje domenowe: nazwy jak w docs/architecture.md (Recipe, Product, RecipeIngredient, IngredientSubstitute, RecipeGroup, DayPlan, MealSlot).

## Struktura plików

- `apps/web`, `apps/admin`: App Router. Server Actions obok route'ów albo w `app/**/actions.ts` (TODO: ustalić).
- `packages/db`: schemat + migracje. `packages/domain`: funkcje czyste + `*.test.ts`.

## Obsługa błędów

- Server Actions zwracają wynik `{ ok: true, data } | { ok: false, error }` zamiast rzucać do klienta (TODO: potwierdzić). `notFound()` dla brakujących zasobów.

## Testy

- Logika przeliczeń: testy jednostkowe z konkretnymi przykładami liczbowymi (np. 2 porcje → 4 porcje, zamiennik o innej wadze przeliczony na porcje).
- TODO: framework testów (Jest / Vitest), lokalizacja plików (`*.spec.ts` obok kodu?).

## Commity i branche

- TODO: konwencja (np. Conventional Commits: `feat:`, `fix:`, `chore:`).
