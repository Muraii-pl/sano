# Bieżące zadanie: brak

Ostatnie zakończone: **scaffold monorepo** (2026-11-26), szczegóły niżej. Kolejne zadanie zaplanuj przez `/plan`.

## Zakończone: scaffold monorepo

- [x] Decyzje: pnpm, Prisma, Tailwind, DDD, bez testów w MVP (ADR 001)
- [x] Root: pnpm workspace, `tsconfig.base.json`, prettier, `.env.example`, porty 7410/7411/7432
- [x] `packages/domain`: shared kernel, konteksty catalog / recipes / meal-planning, `scaleRecipe`
- [x] `packages/db`: schemat Prisma 7, migracje `init` i `substitutes_preview_only`, seed (3 własne przepisy)
- [x] `packages/core`: `ListRecipes`, `GetRecipeDetails`, `ListRecipeGroups`, repozytoria Prisma, formatery
- [x] `apps/web`: lista przepisów (7410)
- [x] `apps/admin`: tabela przepisów (7411), ta sama baza co web
- [x] Docker Compose: postgres, migrate, web, admin (wspólny Dockerfile)
- [x] Hook prettiera, komendy i zasady w CLAUDE.md

Weryfikacja: lint i typecheck czyste, `next build` bez dostępu do bazy, `docker compose up` stawia całość i obie aplikacje pokazują przepisy z bazy.

## Kolejne zadania (propozycja kolejności)

- [ ] Web: szczegóły przepisu (porcje +/-, składniki z miarami, zamienniki w podglądzie, kroki, wskazówki)
- [ ] Web: plan dnia (liczba posiłków, wybór przepisu do posiłku, porcje)
- [ ] Admin: CRUD produktów (makro na 100 g, miary domowe)
- [ ] Admin: CRUD grup przepisów (lista grup do zdefiniowania)
- [ ] Admin: CRUD przepisów (składniki, zamienniki, kroki, wskazówki, zdjęcie)
- [ ] Admin: ustawienia aplikacji w bazie + ekran „Ustawienia”. Pierwsze ustawienie: próg tolerancji kcal zamienników, domyślnie 10%.
- [ ] Admin: ostrzeżenie w formularzu zamiennika, gdy kcal odbiega od oryginału o więcej niż próg z ustawień (reguła w `packages/domain`, próg jako parametr)
- [ ] PWA (Serwist) + reverse proxy z HTTPS w VPN (ADR 002)

## Dług techniczny

- [ ] Obraz `migrate` ~2 GB: odchudzić (np. `pnpm deploy` tylko `@sano/db`)
- [ ] Sprawdzić migracje na pustej bazie (świeży wolumen)
- [ ] `next.config.ts` i `globals.css` zduplikowane w web i admin: wydzielić, gdy zaczną się różnić albo przy trzeciej kopii
