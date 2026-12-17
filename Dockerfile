# Wspólny Dockerfile dla monorepo.
#   docker build --target app --build-arg APP=web .
#   docker build --target app --build-arg APP=admin .
#   docker build --target migrate .
# W praktyce używaj docker-compose.yml.

ARG NODE_VERSION=24
ARG PNPM_VERSION=12.23.0

# ---------- node-openssl: Node + openssl (wspólna podstawa base i migrate) ----------
FROM node:${NODE_VERSION}-bookworm-slim AS node-openssl
# openssl: wymagany przez silnik migracji Prismy
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# ---------- base: Node + pnpm ----------
FROM node-openssl AS base
ARG PNPM_VERSION
RUN npm install -g pnpm@${PNPM_VERSION}
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo

# ---------- deps + kod: cały workspace (dla buildu aplikacji i deployu `@sano/db`) ----------
FROM base AS workspace
COPY . .
# postinstall w packages/db generuje klienta Prisma. prisma.config.ts wymaga DATABASE_URL
# nawet do `generate` (bez łączenia z bazą), więc podajemy atrapę tylko dla tego polecenia.
# Prawdziwy adres serwisy dostają z docker-compose.yml.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm install --frozen-lockfile

# ---------- db-deploy: sam pakiet @sano/db z własnym node_modules ----------
# `pnpm deploy` kopiuje pakiet z jego zależnościami (z devDependencies, bo tam jest CLI `prisma`)
# do /repo/out/db. Skrypty muszą się wykonać: postinstall `@prisma/engines` pobiera silnik migracji,
# a postinstall pakietu generuje klienta (stąd znów atrapa DATABASE_URL). Katalog jest dwa poziomy
# pod /repo, bo `prisma generate` czyta tsconfig.json z `extends: ../../tsconfig.base.json`.
FROM workspace AS db-deploy
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    pnpm --filter @sano/db deploy /repo/out/db

# ---------- migrate: jednorazowe `prisma migrate deploy` ----------
# Na czystym Node zamiast całego workspace: obraz ma tylko Prismę, migracje i openssl
# (wymagany przez silnik migracji). Bez pnpm, CLI Prismy wołamy bezpośrednio, jako użytkownik
# `node` z obrazu Node (migracja niczego nie zapisuje na dysku).
# `prisma.config.ts` szuka `../../.env`, czyli tu `/.env`: pliku celowo nie ma, DATABASE_URL
# przychodzi tylko ze środowiska (docker-compose.yml).
FROM node-openssl AS migrate
WORKDIR /db
COPY --from=db-deploy --chown=node:node /repo/out/db ./
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

# ---------- build aplikacji ----------
FROM workspace AS build
ARG APP
RUN test -n "${APP}" || (echo "Ustaw --build-arg APP=web|admin" && exit 1)
RUN pnpm --filter "@sano/${APP}" build
# APP_VERSION trafia do etykiety obrazu. Podana wersja musi się zgadzać z package.json aplikacji,
# żeby etykieta nie kłamała; `unknown` (zwykłe `docker compose build`) przechodzi bez sprawdzenia.
# ARG dopiero po buildzie: inna wartość nie unieważnia cache `next build`.
ARG APP_VERSION=unknown
RUN test "${APP_VERSION}" = unknown \
    || test "${APP_VERSION}" = "$(node -p "require('./apps/${APP}/package.json').version")" \
    || (echo "APP_VERSION=${APP_VERSION} nie zgadza się z apps/${APP}/package.json" && exit 1)

# ---------- app: lekki obraz runtime z serwerem standalone ----------
FROM node:${NODE_VERSION}-bookworm-slim AS app
ARG APP
ARG APP_VERSION=unknown
LABEL org.opencontainers.image.title="sano-${APP}" \
      org.opencontainers.image.version="${APP_VERSION}"
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    APP=${APP}
WORKDIR /srv
RUN groupadd --system app && useradd --system --gid app app
COPY --from=build --chown=app:app /repo/apps/${APP}/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/${APP}/.next/static ./apps/${APP}/.next/static
COPY --from=build --chown=app:app /repo/apps/${APP}/public ./apps/${APP}/public
USER app
EXPOSE 3000
CMD ["sh", "-c", "exec node apps/${APP}/server.js"]
