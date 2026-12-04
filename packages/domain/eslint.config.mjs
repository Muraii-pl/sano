import { defineConfig } from "eslint/config";
import sheriff from "@sheriff-arch/eslint-plugin-sheriff";
import tseslint from "typescript-eslint";

// Domena to czysty TypeScript: reguły TS + granice kontekstów (Sheriff, sheriff.config.ts).
export default defineConfig([
  { ignores: ["sheriff.config.ts"] },
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    extends: [sheriff.configs.all],
  },
  // Domena nie zależy od innych pakietów, bazy ani frameworka (CLAUDE.md, ADR 004).
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(@sano/|@prisma/|next($|/)|react($|/)|react-dom($|/))",
              message:
                "Domena to czysty TypeScript: bez innych pakietów Sano, bazy i frameworka (packages/domain/CLAUDE.md).",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Dynamiczny import omija granice: domena importuje statycznie.",
        },
      ],
    },
  },
]);
