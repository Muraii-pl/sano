# packages/domain (logika domenowa)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy logiki domenowej.

- Czysty TypeScript: bez Reacta, Next.js i dostępu do bazy. Same funkcje i typy.
- Zawiera przeliczanie porcji, sumowanie makro, przeliczanie zamienników (tylko podgląd, bez wpływu na makro) i formatowanie miar domowych (docs/architecture.md#przeliczanie-porcji).
- Struktura: `shared/` (value objects, identyfikatory, błędy), a dalej jeden katalog na kontekst (`catalog/`, `recipes/`, `meal-planning/`, `settings/`). Porty repozytoriów (interfejsy) leżą w kontekście, implementacje w `packages/core`.
- Granice kontekstów pilnuje Sheriff (`/sheriff.config.ts`, ADR 007): shared ← catalog ← recipes ← meal-planning, settings tylko shared. Importy `@sano/*`, Prismy, Next i Reacta blokuje `no-restricted-imports` (`eslint.config.mjs`). Nowa zależność między kontekstami: wpis w `sheriff.config.ts`.
- Niezmienniki sprawdzaj w fabrykach `create()`/`of()` przez `invariant()`. Niepoprawny obiekt nie może powstać.
- Testy: brak w MVP. Po MVP to pierwszy pakiet do pokrycia testami (przykłady liczbowe przeliczeń).
- Zaokrąglaj tylko w funkcjach formatujących do wyświetlania, nigdy w obliczeniach.
