# Konwencje

Uzupełniaj po scaffoldzie projektów. Wpisuj tylko to, co faktycznie obowiązuje.

## Styl kodu
- TypeScript w trybie `strict` w obu aplikacjach.
- Formatowanie i lint: TODO (prettier + eslint?), konfiguracja wspólna w root.

## Nazewnictwo
- Kod (identyfikatory, nazwy plików) po angielsku. Teksty UI po polsku.
- Encje domenowe: nazwy jak w docs/architecture.md (Recipe, Product, RecipeIngredient, IngredientSubstitute, RecipeGroup, DayPlan, MealSlot).

## Struktura plików
- `apps/api`: moduł NestJS per obszar domeny (`recipes`, `products`, `meal-plans`…).
- `apps/web`: TODO (feature folders?).

## Obsługa błędów
- API: wyjątki NestJS (`NotFoundException` itd.), spójny format błędu. TODO: ustalić format.

## Testy
- Logika przeliczeń: testy jednostkowe z konkretnymi przykładami liczbowymi (np. 2 porcje → 4 porcje, zamiennik o innej wadze).
- TODO: framework testów (Jest / Vitest), lokalizacja plików (`*.spec.ts` obok kodu?).

## Commity i branche
- TODO: konwencja (np. Conventional Commits: `feat:`, `fix:`, `chore:`).
