import { defineConfig } from "eslint/config";
import sheriff from "@sheriff-arch/eslint-plugin-sheriff";
import tseslint from "typescript-eslint";

// Core: reguły TS + granice warstw i kontekstów (Sheriff, /sheriff.config.ts) + granice pakietów,
// których Sheriff nie widzi (`@sano/*`), przez `no-restricted-imports` (ADR 004, ADR 007).

/** Core nie importuje własnych wejść ani frameworka. */
const packagePatterns = [
  {
    regex: "^@sano/core($|/)",
    message: "Wewnątrz core importuj ścieżką względną, nie przez wejście pakietu.",
  },
  {
    regex: "^(next|react|react-dom)($|/)",
    message: "Core nie zależy od frameworka: to robią aplikacje (ADR 004).",
  },
];

/** Baza tylko w infrastrukturze i fasadach. */
const dbPattern = {
  regex: "^(@sano/db|pg)($|/)",
  message: "Baza tylko w infrastructure/ (repozytoria) i composition/ (fasady), ADR 004.",
};

export default defineConfig([
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    extends: [sheriff.configs.all],
    rules: {
      "no-restricted-imports": ["error", { patterns: [...packagePatterns, dbPattern] }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Dynamiczny import omija granice: importuj statycznie.",
        },
      ],
    },
  },
  {
    files: ["src/infrastructure/**/*.ts", "src/composition/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: packagePatterns }] },
  },
  // Use case'y sięgają do presentation tylko po formatery do komunikatów (packages/core/CLAUDE.md).
  {
    files: ["src/application/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...packagePatterns,
            dbPattern,
            {
              regex: "/presentation/(?!format$)",
              message:
                "Z presentation use case bierze tylko formatery (presentation/format) do komunikatów.",
            },
          ],
        },
      ],
    },
  },
  // Formatery i podgląd trafiają do komponentów klienckich: nic serwerowego.
  {
    files: ["src/presentation/**/*.ts", "src/format.ts", "src/preview.ts", "src/offline.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...packagePatterns,
            dbPattern,
            {
              regex: "^(server-only|node:)",
              message: "To wejście działa w przeglądarce: bez modułów serwerowych.",
            },
          ],
        },
      ],
    },
  },
]);
