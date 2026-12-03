#!/usr/bin/env bash
# Buduje i uruchamia całość w Dockerze z wersjami aplikacji w etykietach obrazów (ADR 006).
# Wersje bierze z package.json aplikacji; Dockerfile sprawdza, że się zgadzają.
# Dodatkowe argumenty idą do `docker compose up`, np. `pnpm docker:up web`.
set -euo pipefail
cd "$(dirname "$0")/.."

WEB_VERSION="$(node -p 'require("./apps/web/package.json").version')"
ADMIN_VERSION="$(node -p 'require("./apps/admin/package.json").version')"
export WEB_VERSION ADMIN_VERSION

echo "web ${WEB_VERSION}, admin ${ADMIN_VERSION}"
exec docker compose up -d --build "$@"
