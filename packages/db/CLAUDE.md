# packages/db (Prisma: schemat, migracje, klient)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy bazy.

- Jedyne miejsce ze schematem bazy i migracjami. Używają go zarówno `apps/web`, jak i `apps/admin`.
- Zmiana schematu: najpierw zapytaj, potem wygeneruj migrację. Nie edytuj migracji już zastosowanych.
- Encje i nazwy zgodne z docs/architecture.md#model-domeny-wstępny.
- Gramatury przechowuj w gramach (liczby, nie stringi). Wartości odżywcze trzymaj na 100 g.
- Eksportuj klienta jako singleton, żeby nie mnożyć połączeń przy hot reloadzie w Next.js dev.
- Schemat w `prisma/schema.prisma`, konfiguracja w `prisma.config.ts` (czyta `.env` z roota repo).
- Po zmianie schematu, z roota: `pnpm db:migrate --name <opis>`, potem `pnpm db:generate`, a w razie potrzeby `pnpm db:seed`.
- Seed (`prisma/seed.ts`) zawiera wyłącznie własne, wymyślone przepisy. Nie kopiuj treści z innych aplikacji.
- Aplikacje nie importują tego pakietu. Korzysta z niego tylko `packages/core`.
