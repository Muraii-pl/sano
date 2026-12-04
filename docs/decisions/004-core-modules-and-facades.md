# 004. Core podzielony na moduły kontekstów i fasady aplikacji

- Status: przyjęta (fasada web rozszerzona o zapis planowania i profili przez ADR 005)
- Data: 2026-12-01

## Kontekst

ADR 001 ustalił `packages/core` jako jedyne wejście aplikacji do danych: composition root `getCore()` w `container.ts`. Po CRUD produktów, grup i przepisów był to płaski obiekt z 26 use case'ami dla obu aplikacji:

- nie było widać kontekstów domeny (katalog, przepisy, ustawienia), choć domena jest nimi podzielona;
- web miał dostęp do wszystkich operacji zapisu admina (np. `deleteProduct`, `publishRecipe`), choć używa tylko trzech operacji odczytu;
- tworzenie repozytoriów Prisma mieszało się z rejestracją use case'ów w jednej funkcji.

Użytkownik ocenił go jako „zbyt ogólny, bez DDD i Clean Code”.

## Decyzja

1. **Zestaw portów** (`application/repositories.ts`): interfejs `Repositories` z portów domeny. Moduły aplikacji zależą od niego, nie od Prisma.
2. **Implementacja portów** (`infrastructure/prisma/repositories.ts`): `createPrismaRepositories(prisma)`, jedyne miejsce, które łączy porty z klasami Prisma.
3. **Moduł na kontekst** (fabryki w `application/<kontekst>/*-module.ts`), każdy bierze tylko potrzebne repozytoria (`Pick<Repositories, …>`):
   - `createCatalogModule` (repozytoria `products`, `measureUnits`, `settings`): `products`, `measureUnits`;
   - przepisy w osobnych plikach, żeby fasada web nie ładowała kodu admina: `createPublishedRecipes` (odczyt dla aplikacji, `published-recipes-module.ts`), `createRecipeAdministration` (admin, `recipe-administration-module.ts`), `createRecipeGroupsReading` (odczyt grup) i `createRecipeGroups` (odczyt + zarządzanie);
   - `createSettingsModule`.
4. **Fasada na aplikację** (`composition/`), wejścia pakietu `server-only`:
   - `@sano/core/web` → `getWebCore()`: `recipes.{list, details}`, `recipeGroups.list` (od ADR 005 także `profiles.*` i `day.*`);
   - `@sano/core/admin` → `getAdminCore()`: `catalog.{products, measureUnits}`, `recipes`, `recipeGroups`, `settings`.
     Obie biorą wspólne, leniwe repozytoria (połączenie z bazą dopiero przy pierwszym użyciu, nie podczas `next build`).
5. **`@sano/core`** zostaje dla tego, co wspólne: błędy, stałe z domeny, typy DTO. `@sano/core/format` i `@sano/core/preview` bez zmian (kod bezpieczny dla klienta).
6. **Granicę pilnuje ESLint**: web nie importuje `@sano/core/admin`, admin nie importuje `@sano/core/web`, żadna aplikacja nie importuje `@sano/db`. Reguły obejmują importy statyczne i typów, reeksporty (`no-restricted-imports`), ścieżki do źródeł `packages/core|db/` (wzorzec) i dynamiczne `import()` (`no-restricted-syntax`). Podścieżki pakietu blokuje też `exports` w `package.json`. Granice warstw i kontekstów wewnątrz `packages/core` i `packages/domain` pilnuje Sheriff (ADR 007).

Domena, use case'y (klasy z `execute`), baza i zachowanie aplikacji bez zmian.

## Konsekwencje

- Wywołania mówią, z jakiego kontekstu pochodzą: `getAdminCore().recipes.publish.execute(...)`, `getWebCore().recipes.details.execute(...)`.
- Web nie ma operacji admina w typie fasady, nie ładuje ich kodu, a import fasady admina (także dynamiczny albo ścieżką do źródeł) to błąd lintera. Celowe obejście (np. wyłączenie reguły komentarzem) zostaje widoczne w review.
- Nowy use case: klasa w `application/<kontekst>/`, rejestracja w module kontekstu, wystawienie tylko w fasadzie aplikacji, która go potrzebuje.
- Moduły można złożyć z innymi implementacjami portów (np. w pamięci do testów domeny i use case'ów po MVP) bez zmian w aplikacjach.
- Endpointy HTTP (Route Handlers, np. offline PWA albo import) wołają te same fasady.

## Rozważane alternatywy

- **Tylko moduły kontekstów, jeden `getCore()` dla obu aplikacji:** czytelniejsza struktura, ale web nadal widzi operacje admina. Odrzucone: granica między aplikacjami ma być w typach, nie w dyscyplinie.
- **Osobny serwis API** (np. NestJS) z aplikacjami jako klientami: odrzucone już w ADR 001. Dziś to drugi proces, kontrakt HTTP i podwójna autoryzacja bez zysku.
- **Kontener DI z biblioteką** (np. tsyringe, inversify): dekoratory i rejestracja po tokenach to więcej magii niż jawne fabryki dla ~30 use case'ów. Do rozważenia, jeśli fabryki przestaną wystarczać.
