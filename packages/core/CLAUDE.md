# packages/core (wspólny backend: application + infrastructure)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy warstwy aplikacji i infrastruktury.

- `src/application/<kontekst>/`: use case'y jako klasy z jedną metodą `execute(input)`. Wejście walidowane schematem zod na początku `execute`. Zwracają DTO (zwykłe obiekty), nigdy encji domenowych.
- `src/infrastructure/prisma/`: implementacje portów z `@sano/domain`. Mapowanie rekord ↔ encja tylko w `mappers.ts`.
- `src/container.ts`: composition root. Każdy nowy use case rejestrujesz tutaj, a aplikacje używają wyłącznie `getCore()`.
- `src/index.ts` ma `import "server-only"`. Formatery do UI są w osobnym wejściu `@sano/core/format`, które można importować także w komponentach klienckich.
- Błędy: `NotFoundError` (aplikacja mapuje na `notFound()`), `DomainError` (naruszenie reguły), `ZodError` (złe wejście).
- Reguł biznesowych nie piszesz tutaj, tylko w `@sano/domain`. Core tylko orkiestruje.
- Szybka weryfikacja use case'a bez Next.js: skrypt `.mts` w scratchpadzie, importujący `src/container.ts` bezpośrednio (omija `server-only`), uruchomiony przez `packages/db/node_modules/.bin/tsx --env-file=../../.env`.
- Komunikaty błędów w use case'ach mogą używać formaterów z `presentation/format` (np. `formatCount` z odmianą liczebników). To jedyny dozwolony import application → presentation: komunikat to tekst dla użytkownika.
