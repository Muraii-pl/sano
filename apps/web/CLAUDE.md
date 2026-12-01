@AGENTS.md

# apps/web (Next.js, PWA użytkownika)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy aplikacji użytkownika.

- App Router. Domyślnie Server Components, a `"use client"` tylko tam, gdzie potrzebna jest interakcja (np. licznik porcji, rozwijanie zamienników).
- Odczyt danych w Server Components, mutacje (plan dnia, wybór przepisu, porcje) przez Server Actions. Jedno i drugie przez use case'y z `@sano/core`.
- Przeliczeń porcji i makro nie implementuj w komponentach, używaj `packages/domain`.
- Mobile-first: projektuj pod ekran telefonu.
- Teksty UI po polsku.
- Własny wygląd aplikacji: zrzuty z docs/reference/ to referencja układu, nie wzór graficzny.
- PWA: manifest + service worker (TODO: biblioteka, np. Serwist). Offline ma działać dla zapisanego tygodnia, a zmiany z offline synchronizują się z bazą (zadanie w tasks/todo.md).
- Komendy (z roota): `pnpm --filter @sano/web dev|build|lint|typecheck`. Port 7410.
- Dane z bazy tylko przez `getWebCore()` z `@sano/core/web`: odczyt opublikowanych przepisów i listy grup. Operacje admina (`@sano/core/admin`) i `@sano/db` blokuje ESLint. Nowa potrzeba web = nowy use case wystawiony w fasadzie web (ADR 004). Komponent czytający bazę: `await connection()` + `<Suspense>` w stronie.
