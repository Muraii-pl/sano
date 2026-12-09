import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
// Rozszerzenie `.ts`: Node 24 ładuje `next.config.ts` natywnie (bez bundlera).
import { devOrigins } from "../../scripts/dev-origins.ts";

// Monorepo: wspólny `.env` leży w roocie repo, a Next.js sam czyta tylko katalog aplikacji.
// W Dockerze zmienne przychodzą ze środowiska kontenera, a brak pliku nie jest błędem.
// forceReload: Next wczytał już env z katalogu aplikacji, a bez tej flagi zwróciłby to z cache.
loadEnvConfig(
  path.resolve(import.meta.dirname, "../.."),
  process.env.NODE_ENV !== "production",
  undefined,
  true,
);

// Wersja aplikacji (ADR 006): z własnego package.json, podbijana przez `pnpm release:version`.
// `env` wpisuje ją do kodu w czasie buildu, więc w runtime nie czytamy pliku.
const { version } = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "package.json"), "utf8"),
) as { version: string };

// Identyfikator builda dla service workera (ADR 009): `/sw.js?v=<wersja>-<build>`, więc każdy build
// (też bez podbicia wersji) daje nowy cache strony offline i ikon. Ustawiony raz w `process.env`,
// żeby procesy robocze builda, które wczytują config ponownie, dostały tę samą wartość.
process.env.SANO_BUILD_ID ??= Date.now().toString(36);

const nextConfig: NextConfig = {
  env: { APP_VERSION: version, APP_BUILD_ID: process.env.SANO_BUILD_ID },
  // Dev z 127.0.0.1, LAN/VPN i Tailscale (scripts/dev-origins.ts).
  allowedDevOrigins: devOrigins(),
  // Docker: samodzielny serwer; tracing od roota monorepo, żeby objąć packages/*.
  output: "standalone",
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
  // Service worker (ADR 009): przeglądarka ma zawsze sprawdzać nową wersję, bez cache HTTP.
  async headers() {
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
