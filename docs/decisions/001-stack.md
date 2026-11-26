# 001. Stack: monorepo Next.js + PostgreSQL

- Status: proponowana
- Data: 2026-11-26

## Kontekst
Aplikacja do planowania posiłków ma być używana głównie na telefonie. Potrzebuje relacyjnego modelu danych (przepisy, składniki, zamienniki, plany dnia) i osobnego panelu admina. Logika przeliczania porcji jest wspólna dla aplikacji użytkownika i admina. Chcemy jeden stack.

## Decyzja
- Next.js (App Router) + TypeScript jako jedyny stack, bez osobnego backendu.
- Monorepo:
  - `apps/web`: aplikacja użytkownika (PWA),
  - `apps/admin`: panel admina,
  - `packages/db`: schemat, migracje i klient ORM,
  - `packages/domain`: logika domenowa.
- Dostęp do danych przez Server Components i Server Actions. Route Handlers tylko tam, gdzie potrzebny jest zwykły endpoint.
- PostgreSQL jako baza danych.
- pnpm workspaces jako menedżer pakietów i monorepo.
- Prisma jako ORM: schemat, migracje i klient w `packages/db`.
- Tailwind CSS do stylów w obu aplikacjach.

## Konsekwencje
- Jeden framework, jeden język i wspólne typy od bazy do UI.
- Brak publicznego REST API. Jeśli kiedyś powstanie aplikacja natywna, trzeba będzie dodać Route Handlers albo osobne API.
- PWA w Next.js wymaga dodatkowej biblioteki do service workera (np. Serwist), a offline trzeba świadomie zaprojektować, bo strony są renderowane na serwerze.
- Dwie aplikacje Next.js korzystają z jednej bazy przez `packages/db`. Migracje uruchamiamy z jednego miejsca.

## Do ustalenia
- Turborepo nad pnpm workspaces (cache buildów): opcjonalnie.
- Framework testów (Vitest?).
- Biblioteka komponentów na Tailwindzie (np. shadcn/ui)?

## Rozważane alternatywy
- NestJS (API) + React SPA: odrzucone. Dwie warstwy i więcej kodu do utrzymania, a nie potrzebujemy osobnego API.
- Next.js + NestJS: odrzucone, bo to dwa stacki.
- Panel admina jako część `apps/web` (np. `/admin`): odrzucone. Osobna aplikacja nie wpływa na rozmiar PWA i łatwiej ją wystawić tylko w VPN oraz później zabezpieczyć.
- Aplikacja natywna (React Native): odłożone, PWA wystarczy na start.
- yarn: odrzucone. Yarn 1 jest w trybie utrzymaniowym, a Yarn Berry (PnP) sprawia problemy z Dockerem i Next.js standalone. pnpm jest szybki, ścisły co do zależności i dobrze wspierany w monorepo.
- Drizzle: odrzucone na rzecz Prismy, która ma czytelny schemat i dojrzałe migracje.
