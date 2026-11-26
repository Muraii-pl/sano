# Bieżące zadanie: scaffold monorepo

## Cel
Działające monorepo pnpm:
- `apps/web` i `apps/admin` (Next.js + Tailwind),
- wspólny backend w pakietach: `packages/db` (Prisma), `packages/core` (logika serwerowa), `packages/domain` (czysta logika),
- całość uruchamiana przez `docker compose up` z PostgreSQL,
- prawdziwe komendy w CLAUDE.md.

Zakres: bez frameworka testów, bez Turborepo, bez PWA (service worker później) i bez ekranów admina (osobne zadanie).

## Wspólny backend
Web i admin korzystają z jednego backendu, ale jako wspólnego kodu, a nie osobnego serwera:
- `packages/db`: schemat Prisma, migracje, klient (singleton).
- `packages/core` (nowy, do akceptacji): funkcje serwerowe używane przez obie aplikacje, np. `getRecipe`, `listRecipesByGroup`, `saveRecipe`. Zawierają schematy walidacji (zod) i wywołują `packages/db` oraz `packages/domain`.
- `packages/domain`: czyste przeliczenia porcji i makro, bez bazy.
- Aplikacje są cienkie. Server Actions i Server Components tylko wołają `packages/core`.

Efekt: jedna logika i jedna baza, dwa procesy Next.js (osobne kontenery, admin tylko w VPN).

## Plan
- [x] Decyzje: pnpm, Prisma, Tailwind (ADR 001)
- [ ] Root: `package.json` (private, `packageManager: pnpm@…`, skrypty `dev`/`build`/`lint`/`typecheck`/`format` przez `pnpm -r`), `pnpm-workspace.yaml`, `tsconfig.base.json`, `.nvmrc` (Node LTS), prettier + eslint
- [ ] `packages/domain`: typy encji + szkielet funkcji przeliczeń (`scaleIngredient`, `sumMacros`, `formatHouseholdMeasure`)
- [ ] `packages/db`: `prisma/schema.prisma` z modelem z docs/architecture.md (Product, HouseholdMeasure, Recipe, RecipeGroup, RecipeIngredient, IngredientSubstitute, DayPlan, MealSlot), pierwsza migracja, klient singleton, seed z 2–3 **własnymi** przykładowymi przepisami
- [ ] `packages/core`: szkielet z 1–2 funkcjami (lista przepisów, szczegóły przepisu) + zod
- [ ] `apps/web`: `create-next-app` (TS, App Router, Tailwind, ESLint), `output: "standalone"`, `transpilePackages`, strona z listą przepisów z seeda
- [ ] `apps/admin`: to samo, strona z listą przepisów (dowód, że admin czyta tę samą bazę)
- [ ] Docker: `apps/web/Dockerfile`, `apps/admin/Dockerfile` (multi-stage, pnpm, standalone), `docker-compose.yml` (postgres + wolumen, jednorazowy serwis `migrate`, web, admin), `.env.example`, `.dockerignore`
- [ ] Hook formatowania: `scripts/hooks/format-edited-file.sh` (prettier) + `PostToolUse` w `.claude/settings.json`, allow dla komend pnpm
- [ ] Uzupełnić komendy w CLAUDE.md, apps/*/CLAUDE.md, packages/*/CLAUDE.md; dopisać `packages/core` do architektury i ADR 001

## Pliki do utworzenia / zmiany
- nowe: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.nvmrc`, `.prettierrc`, `eslint.config.mjs`, `.env.example`, `.dockerignore`, `docker-compose.yml`, `scripts/hooks/format-edited-file.sh`
- nowe: `packages/{domain,db,core}/**`, `apps/{web,admin}/**` (+ Dockerfile)
- zmiany: `CLAUDE.md`, `apps/*/CLAUDE.md`, `packages/*/CLAUDE.md`, `packages/core/CLAUDE.md` (nowy), `docs/architecture.md`, `docs/decisions/001-stack.md`, `.claude/settings.json`, `.gitignore`

## Ryzyka
- **Prisma w Dockerze / standalone:** silnik i wygenerowany klient muszą trafić do obrazu (binaryTargets, tracing w monorepo przez `outputFileTracingRoot`). Najnowsze wersje Prismy zmieniały generator i sposób łączenia. Sprawdzić aktualną dokumentację przy instalacji.
- **pnpm + Next standalone:** symlinki w `node_modules`. Może być potrzebne `node-linker=hoisted` albo `pnpm deploy` w Dockerfile.
- **Brak testów** a zasada w CLAUDE.md „nowa logika = nowy test”. Trzeba zdecydować, czy zawiesić ją na czas MVP (pytanie 2).
- Seed: dane przykładowe piszemy sami, nie przepisujemy przepisów z Respo.

## Weryfikacja
- [ ] `pnpm install` bez błędów
- [ ] `pnpm lint` i `pnpm typecheck` czyste
- [ ] `pnpm build` buduje web i admin
- [ ] `docker compose up` stawia postgres, migracja przechodzi, web i admin odpowiadają na swoich portach i pokazują przepisy z seeda

## Pytania
1. Czy dodać `packages/core` jako wspólną warstwę serwerową? Alternatywa: logika w Server Actions każdej aplikacji, z ryzykiem duplikacji.
2. „Bez testów”: tylko w tym zadaniu, czy na całe MVP? Jeśli na całe MVP, zmienię zasadę w CLAUDE.md na „testy dla `packages/domain` po MVP”.
3. Porty: web `3000`, admin `3001`, postgres tylko w sieci compose (bez wystawiania)? OK?

## Na później (admin)
- [ ] Ustawienia aplikacji w bazie (tabela + use case'y odczytu i zapisu) i ekran „Ustawienia” w adminie. Pierwsze ustawienie: próg tolerancji kcal zamienników, domyślnie 10%.
- [ ] Ostrzeżenie w formularzu zamiennika, gdy kcal odbiega od oryginału o więcej niż próg z ustawień. Reguła w `packages/domain`, próg przekazywany jako parametr.

## Notatki / review
- Odłożone poza ten task: Vitest, Turborepo, PWA (Serwist), ekrany CRUD admina, grupy przepisów, reverse proxy + HTTPS.
