import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
// Rozszerzenie `.ts`: Node 24 ładuje `next.config.ts` natywnie (bez bundlera).
import { baseNextConfig } from "../../scripts/next-config-base.ts";

const nextConfig: NextConfig = {
  // Wspólne z web: env z roota, wersja, standalone, Cache Components, Turbopack.
  ...baseNextConfig(import.meta.dirname, loadEnvConfig),
  // Zdjęcie potrawy (do 10 MB, RECIPE_IMAGE_MAX_BYTES) idzie Server Action. Limit obejmuje
  // wszystkie akcje panelu; admin jest tylko w VPN (ADR 008).
  experimental: {
    serverActions: { bodySizeLimit: "11mb" },
  },
};

export default nextConfig;
