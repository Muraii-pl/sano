import { THEME_COLOR } from "@sano/ui";
import type { MetadataRoute } from "next";

/**
 * Manifest PWA (`/manifest.webmanifest`): instalacja na ekranie początkowym telefonu.
 * Ikony generuje `pnpm pwa:icons` z `app/icon.svg`. Ten sam plik służy jako „any” i „maskable”,
 * bo ma pełne tło, a znak mieści się w strefie, którą Android zostawia po przycięciu do koła.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Sano",
    short_name: "Sano",
    description: "Planowanie posiłków na cały dzień",
    lang: "pl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
