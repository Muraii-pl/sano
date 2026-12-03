# Wspólny Dockerfile dla monorepo.
#   docker build --target app --build-arg APP=web .
#   docker build --target app --build-arg APP=admin .
#   docker build --target migrate .
# W praktyce używaj docker-compose.yml.

ARG NODE_VERSION=24
ARG PNPM_VERSION=12.23.0

# ---------- base: Node + pnpm ----------
FROM node:${NODE_VERSION}-bookworm-slim AS base
ARG PNPM_VERSION
# openssl: wymagany przez silnik migracji Prismy
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@${PNPM_VERSION}
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo

# ---------- deps + kod: cały workspace (dla buildu aplikacji i migracji) ----------
FROM base AS workspace
COPY . .
# postinstall w packages/db generuje klienta Prisma. prisma.config.ts wymaga DATABASE_URL
# nawet do `generate` (bez łączenia z bazą), więc podajemy atrapę tylko dla tego polecenia.
# Prawdziwy adres serwisy dostają z docker-compose.yml.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm install --frozen-lockfile

# ---------- migrate: jednorazowe `prisma migrate deploy` ----------
FROM workspace AS migrate
CMD ["pnpm", "--filter", "@sano/db", "migrate:deploy"]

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
