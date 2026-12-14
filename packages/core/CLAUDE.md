# packages/core (wspólny backend: application + infrastructure)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy warstwy aplikacji i infrastruktury.

- `src/application/<kontekst>/`: use case'y jako klasy z jedną metodą `execute(input)`. Wejście walidowane schematem zod na początku `execute`. Zwracają DTO (zwykłe obiekty), nigdy encji domenowych.
- `src/infrastructure/prisma/`: implementacje portów z `@sano/domain`. Mapowanie rekord ↔ encja tylko w `mappers.ts`.
- Struktura (ADR 004):
  - `src/application/repositories.ts`: zestaw portów (`Repositories`); moduły biorą z niego tylko potrzebne (`Pick<Repositories, …>`).
  - `src/application/<kontekst>/*-module.ts`: fabryki modułów kontekstów (`createCatalogModule`, `createPublishedRecipes`, `createRecipeAdministration`, `createRecipeGroupsReading`, `createRecipeGroups`, `createSettingsModule`, `createProfiles`, `createDayPlanning`, `createShopping`). „Dziś” z portu `Clock` (`zonedClock(APP_TIME_ZONE)`), nie z `new Date()` w use case'ach. Część dla web trzymaj w osobnym pliku niż część admina, żeby fasada web nie ładowała kodu admina.
  - `src/infrastructure/prisma/repositories.ts`: jedyne miejsce, które łączy porty z klasami Prisma.
  - `src/composition/`: fasady aplikacji (`getWebCore()`, `getAdminCore()`) i wspólne, leniwe repozytoria. Wejścia pakietu: `@sano/core/web`, `@sano/core/admin`.
- Nowy use case: klasa w `application/<kontekst>/`, rejestracja w module kontekstu, wystawienie tylko w fasadzie aplikacji, która go potrzebuje (web nie dostaje operacji admina).
- `src/index.ts` ma `import "server-only"`. Formatery do UI są w osobnym wejściu `@sano/core/format`, a podgląd przeliczeń w formularzu (makro na porcję, kcal zamiennika) w `@sano/core/preview`. Oba można importować w komponentach klienckich; `preview` tylko zamienia tekst z pól na liczby i woła funkcje domeny.
- Zdjęcia potraw (ADR 008): porty `RecipeImageReader` / `RecipeImageStore` w `application/recipe-images.ts`, implementacja S3 w `infrastructure/storage/`. Obróbka `sharp` (`recipe-image-processing.ts`) ładuje się tylko z fasady admina (`composition/admin-image-storage.ts`); web dostaje sam odczyt. Nazwy plików i wersji tylko w `presentation/recipe-image.ts`. Adres zdjęcia zmienia `RecipeRepository.changeImage` (bez zmiany wersji przepisu), nie `save`.
- Lista zakupów (ADR 010): port `ShoppingListEvents` w `application/shopping-list-events.ts`, implementacja `infrastructure/postgres-shopping-list-events.ts` (`pg_notify` + jedno leniwe połączenie `pg` z `LISTEN`), fasada przez `composition/shopping-list-events.ts`. Zapis listy i planu dnia wysyła `publish(ownerId)`. Use case'y listy dostają `profileId` profilu, który działa, a uprawnienia sprawdza agregat. `pg` tylko w infrastructure i composition (ESLint).
- Błędy: `NotFoundError` (aplikacja mapuje na `notFound()`), `DomainError` (naruszenie reguły), `ZodError` (złe wejście).
- Reguł biznesowych nie piszesz tutaj, tylko w `@sano/domain`. Core tylko orkiestruje.
- Szybka weryfikacja use case'a bez Next.js: skrypt `.mts` w scratchpadzie, importujący `src/composition/admin.ts` albo `src/composition/web.ts` bezpośrednio (omija `server-only`), uruchomiony z `packages/core` przez `../db/node_modules/.bin/tsx --env-file=../../.env`.
- Granice warstw i kontekstów pilnuje `pnpm lint` (ADR 007): Sheriff (`/sheriff.config.ts`: application nie sięga do infrastructure, infrastructure widzi tylko wspólne pliki `application/`, presentation nic z core, konteksty jak w domenie) i `no-restricted-imports` (`eslint.config.mjs`: `@sano/db` tylko w infrastructure i composition, `server-only`/`node:*` nie w presentation, `format.ts`, `preview.ts`). Nowy port, którego implementacja jest w infrastructure, kładź wprost w `application/` (jak `repositories.ts`).
- Komunikaty błędów w use case'ach mogą używać formaterów z `presentation/format` (np. `formatCount` z odmianą liczebników). To jedyny dozwolony import application → presentation: komunikat to tekst dla użytkownika.
