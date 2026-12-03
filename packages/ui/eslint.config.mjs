import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Te same reguły co w aplikacjach (React, hooki, dostępność), bez granic fasad core:
// `@sano/ui` nie importuje ani core, ani bazy.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Pakiet nie ma katalogu `pages` (to nie aplikacja Next), więc reguła tylko ostrzegałaby o tym.
  { rules: { "@next/next/no-html-link-for-pages": "off" } },
]);
