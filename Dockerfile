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

# ---------- app: lekki obraz runtime z serwerem standalone ----------
FROM node:${NODE_VERSION}-bookworm-slim AS app
ARG APP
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
