import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// Pakiet bazy: reguły TS i granica z ADR 007. `@sano/domain` jest devDependency tylko dla seeda
// (sprawdzenie odwołań w krokach), więc kod pakietu (`src/`, klient dla core) jej nie importuje.
export default defineConfig([
  { ignores: ["src/generated/**"] },
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^@sano/",
              message:
                "Kod pakietu bazy nie zależy od innych pakietów Sano; domena tylko w seedzie (ADR 007).",
            },
          ],
        },
      ],
    },
  },
]);
