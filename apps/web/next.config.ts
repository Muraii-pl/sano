import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
// Rozszerzenie `.ts`: Node 24 ładuje `next.config.ts` natywnie (bez bundlera).
import { baseNextConfig } from "../../scripts/next-config-base.ts";

// Wspólne z adminem: env z roota, wersja, standalone, Cache Components, Turbopack.
const base = baseNextConfig(import.meta.dirname, loadEnvConfig);

// Identyfikator builda dla service workera (ADR 009): `/sw.js?v=<wersja>-<build>`, więc każdy build
// (też bez podbicia wersji) daje nowy cache strony offline i ikon. Ustawiony raz w `process.env`,
// żeby procesy robocze builda, które wczytują config ponownie, dostały tę samą wartość.
process.env.SANO_BUILD_ID ??= Date.now().toString(36);

const nextConfig: NextConfig = {
  ...base,
  env: { ...base.env, APP_BUILD_ID: process.env.SANO_BUILD_ID },
  // Service worker (ADR 009): przeglądarka ma zawsze sprawdzać nową wersję, bez cache HTTP.
  async headers() {
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
  },
};

export default nextConfig;
