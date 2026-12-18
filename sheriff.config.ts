import { sameTag, type SheriffConfig } from "@sheriff-arch/sheriff-core";

/**
 * Granice modułów wewnątrz pakietów (sprawdza `pnpm lint` w pakietach z wtyczką Sheriff).
 *
 * Config leży w korzeniu repo, bo Sheriff szuka go w katalogu ostatniego tsconfig w łańcuchu
 * `extends` (u nas `tsconfig.base.json`). Importów między pakietami (`@sano/*`) Sheriff nie
 * rozwiązuje, więc te granice pilnuje `no-restricted-imports` w `eslint.config.mjs` pakietów
 * i aplikacji (ADR 007).
 *
 * Nowa zależność między modułami to decyzja, nie przypadek: dopisz ją tutaj.
 */

/** Konteksty: shared ← catalog ← recipes ← meal-planning; settings tylko shared. Domena i core tak samo. */
const contextRules = (prefix: string) => ({
  [`${prefix}:shared`]: sameTag,
  [`${prefix}:catalog`]: [sameTag, `${prefix}:shared`],
  [`${prefix}:recipes`]: [sameTag, `${prefix}:shared`, `${prefix}:catalog`],
  [`${prefix}:meal-planning`]: [
    sameTag,
    `${prefix}:shared`,
    `${prefix}:catalog`,
    `${prefix}:recipes`,
  ],
  [`${prefix}:settings`]: [sameTag, `${prefix}:shared`],
});

export const config: SheriffConfig = {
  entryPoints: {
    domain: "./packages/domain/src/index.ts",
    "core-web": "./packages/core/src/web.ts",
    "core-admin": "./packages/core/src/admin.ts",
    "core-format": "./packages/core/src/format.ts",
    "core-preview": "./packages/core/src/preview.ts",
    "core-offline": "./packages/core/src/offline.ts",
    "core-index": "./packages/core/src/index.ts",
  },
  // Moduły nie mają plików `index.ts`: modułem jest katalog.
  enableBarrelLess: true,
  modules: {
    "packages/domain/src/<context>": "domain:<context>",
    // Core: warstwy (ADR 004). Pliki wprost w `application/` (błędy, porty, parsowanie pól)
    // są wspólne dla kontekstów: tag `core-app:shared`.
    "packages/core/src/application": "core-app:shared",
    "packages/core/src/application/<context>": "core-app:<context>",
    "packages/core/src/infrastructure": "core:infrastructure",
    "packages/core/src/composition": "core:composition",
    "packages/core/src/presentation": "core:presentation",
  },
  depRules: {
    // Pliki poza modułami: wejścia pakietów (`src/index.ts`, `web.ts`, `admin.ts`, `format.ts`,
    // `preview.ts`, `offline.ts`). Wejście nie sięga do infrastruktury: tylko przez fasadę (composition).
    root: ["noTag", "domain:*", "core-app:*", "core:composition", "core:presentation"],
    noTag: ["noTag", "domain:*", "core-app:*", "core:composition", "core:presentation"],

    ...contextRules("domain"),

    // Use case'y: tylko swój kontekst, konteksty niżej i formatery do komunikatów (presentation;
    // tylko `presentation/format`, pilnuje tego `no-restricted-imports` w core).
    ...Object.fromEntries(
      Object.entries(contextRules("core-app")).map(([tag, allowed]) => [
        tag,
        tag === "core-app:shared"
          ? allowed
          : [...(Array.isArray(allowed) ? allowed : [allowed]), "core:presentation"],
      ]),
    ),
    // Implementacje portów: błędy i porty z `application/`, nic z use case'ów. Presentation: nazwy
    // plików zdjęć (`presentation/recipe-image`), wspólne dla zapisu, odczytu i `recipeImageSources`.
    "core:infrastructure": [sameTag, "core-app:shared", "core:presentation"],
    // Fasady łączą wszystko.
    "core:composition": [sameTag, "core-app:*", "core:infrastructure", "core:presentation"],
    // Formatery są bezpieczne w komponentach klienckich: nic z reszty core.
    "core:presentation": sameTag,
  },
};
