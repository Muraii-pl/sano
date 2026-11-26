# 001. Stack: monorepo NestJS + React PWA + PostgreSQL

- Status: proponowana
- Data: 2026-11-26

## Kontekst
Aplikacja do planowania posiłków ma być używana głównie na telefonie. Potrzebuje backendu z relacyjnym modelem danych (przepisy, składniki, zamienniki, plany dnia), a logika przeliczania porcji jest wspólna dla frontu i backendu.

## Decyzja
- Monorepo z `apps/api` (NestJS) i `apps/web` (React jako PWA).
- PostgreSQL jako baza danych.
- Współdzielona logika domenowa w osobnym pakiecie (TODO: `packages/domain`).

## Konsekwencje
- Jeden język (TypeScript) i wspólne typy w całym projekcie.
- PWA zamiast aplikacji natywnej: prostszy deployment, ograniczenia offline/push do sprawdzenia.

## Do ustalenia
- Narzędzie monorepo / menedżer pakietów: npm workspaces, pnpm, Nx?
- ORM: Prisma, TypeORM, Drizzle?
- Bundler frontu: Vite?
- Framework testów.

## Rozważane alternatywy
- Aplikacja natywna (React Native): odłożone, PWA wystarczy na start.
