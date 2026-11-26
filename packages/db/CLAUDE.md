# packages/db (Prisma: schemat, migracje, klient)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy bazy.

- Jedyne miejsce ze schematem bazy i migracjami. Używają go zarówno `apps/web`, jak i `apps/admin`.
- Zmiana schematu: najpierw zapytaj, potem wygeneruj migrację. Nie edytuj migracji już zastosowanych.
- Encje i nazwy zgodne z docs/architecture.md#model-domeny-wstępny.
- Gramatury przechowuj w gramach (liczby, nie stringi). Wartości odżywcze trzymaj na 100 g.
- Eksportuj klienta jako singleton, żeby nie mnożyć połączeń przy hot reloadzie w Next.js dev.
- Schemat w `prisma/schema.prisma`. Po zmianie schematu: migracja (`prisma migrate dev`) i wygenerowanie klienta.
- Dokładne komendy pnpm (generate, migrate, seed): TODO po scaffoldzie.
