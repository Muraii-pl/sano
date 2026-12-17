import { readFileSync } from "node:fs";
import path from "node:path";
// Rozszerzenie `.ts`: Node 24 ładuje `next.config.ts` (i to, co importuje) natywnie, bez bundlera.
import { devOrigins } from "./dev-origins.ts";

/** `loadEnvConfig` z `@next/env`: przekazuje go aplikacja, bo pakiety Next nie są widoczne z `scripts/`. */
type LoadEnvConfig = (
  dir: string,
  dev?: boolean,
  log?: undefined,
  forceReload?: boolean,
) => unknown;

/**
 * Wspólna część `next.config.ts` aplikacji monorepo (web, admin). Aplikacja rozpakowuje wynik
 * do swojego `NextConfig` i dopisuje tylko różnice (np. web: service worker, admin: limit
 * Server Actions), więc typy sprawdza `next` po stronie aplikacji. Łączenie jest płytkie: pole
 * obiektowe (`env`, `experimental`) z bazy aplikacja musi scalić sama, jak `env` w web, bo inaczej
 * je nadpisze. Bez importów z `next`:
 * `scripts/` nie ma go w zależnościach (pnpm nie wynosi pakietów do roota).
 */
export function baseNextConfig(appDir: string, loadEnvConfig: LoadEnvConfig) {
  const root = path.resolve(appDir, "../..");

  // Monorepo: wspólny `.env` leży w roocie repo, a Next.js sam czyta tylko katalog aplikacji.
  // W Dockerze zmienne przychodzą ze środowiska kontenera, a brak pliku nie jest błędem.
  // forceReload: Next wczytał już env z katalogu aplikacji, a bez tej flagi zwróciłby to z cache.
  loadEnvConfig(root, process.env.NODE_ENV !== "production", undefined, true);

  // Wersja aplikacji (ADR 006): z jej package.json, podbijana przez `pnpm release:version`.
  // `env` wpisuje ją do kodu w czasie buildu, więc w runtime nie czytamy pliku.
  const { version } = JSON.parse(readFileSync(path.resolve(appDir, "package.json"), "utf8")) as {
    version: string;
  };

  return {
    env: { APP_VERSION: version } as Record<string, string | undefined>,
    // Dev z 127.0.0.1, LAN/VPN i Tailscale (scripts/dev-origins.ts).
    allowedDevOrigins: devOrigins(),
    // Docker: samodzielny serwer; tracing od roota monorepo, żeby objąć packages/*.
    output: "standalone" as const,
    outputFileTracingRoot: root,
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
}
