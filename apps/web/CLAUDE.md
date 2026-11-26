# apps/web (Next.js, PWA użytkownika)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy aplikacji użytkownika.

- App Router. Domyślnie Server Components, a `"use client"` tylko tam, gdzie potrzebna jest interakcja (np. licznik porcji, rozwijanie zamienników).
- Odczyt danych w Server Components przez `packages/db`. Mutacje (plan dnia, wybór przepisu, porcje) przez Server Actions.
- Przeliczeń porcji i makro nie implementuj w komponentach, używaj `packages/domain`.
- Mobile-first: projektuj pod ekran telefonu.
- Teksty UI po polsku.
- Własny wygląd aplikacji: zrzuty z docs/reference/ to referencja układu, nie wzór graficzny.
- PWA: manifest + service worker (TODO: biblioteka, np. Serwist). Offline ma działać co najmniej dla bieżącego planu dnia.
- Komendy (dev, test, lint, build): TODO po scaffoldzie.
