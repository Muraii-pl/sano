import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import path from "node:path";

// Monorepo: wspólny `.env` leży w roocie repo, a Next.js sam czyta tylko katalog aplikacji.
// W Dockerze zmienne przychodzą ze środowiska kontenera, a brak pliku nie jest błędem.
// forceReload: Next wczytał już env z katalogu aplikacji, a bez tej flagi zwróciłby to z cache.
loadEnvConfig(
  path.resolve(import.meta.dirname, "../.."),
  process.env.NODE_ENV !== "production",
  undefined,
  true,
);

const nextConfig: NextConfig = {
  // Docker: samodzielny serwer; tracing od roota monorepo, żeby objąć packages/*.
  output: "standalone",
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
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
