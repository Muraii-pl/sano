# Bieżące zadanie

## Cel
Scaffold monorepo Next.js: `apps/web` (PWA), `apps/admin`, `packages/db`, `packages/domain`, wszystko w Docker Compose z PostgreSQL. Działające komendy w CLAUDE.md.

## Plan
- [x] Podjąć decyzje z docs/decisions/001-stack.md: pnpm, Prisma, Tailwind
- [ ] Framework testów (Vitest?)
- [ ] Wygenerować `apps/web`, `apps/admin`, `packages/db`, `packages/domain`
- [ ] Dockerfile per aplikacja + `docker-compose.yml` (postgres, web, admin, migracje) + `.env.example`
- [ ] Admin MVP: CRUD przepisów, produktów, zamienników i grup (bez logowania)
- [ ] Wspólny prettier + eslint, hook formatowania w `.claude/settings.json`
- [ ] Uzupełnić komendy w CLAUDE.md i podprojektach
- [ ] Zdefiniować grupy przepisów
- [ ] Reverse proxy + HTTPS w VPN (wymagane przez PWA), patrz ADR 002

## Weryfikacja
- [ ] Testy przechodzą
- [ ] Lint i typecheck czyste

## Notatki / review
