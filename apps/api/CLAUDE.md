# apps/api (NestJS)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy backendu.

- Jeden moduł NestJS na obszar domeny (recipes, products, recipe-groups, meal-plans).
- Wejście walidowane przez DTO (TODO: class-validator / zod). Nie przyjmuj surowych obiektów.
- Kontrolery są cienkie, logika siedzi w serwisach, a przeliczenia porcji i makro we współdzielonej logice domenowej (docs/architecture.md#przeliczanie-porcji).
- Zmiana schematu bazy wymaga migracji i pytania do użytkownika przed jej wykonaniem.
- Komendy (test, lint, migracje): TODO po scaffoldzie.
