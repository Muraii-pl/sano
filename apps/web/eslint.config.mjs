import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Granica fasad core (ADR 004): ta aplikacja nie importuje fasady drugiej ani bazy.
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@sano/core/admin",
              message:
                'web ma tylko odczyt opublikowanych przepisów: getWebCore() z "@sano/core/web".',
            },
            {
              name: "@sano/db",
              message: "Dane tylko przez fasadę z @sano/core (ADR 001).",
            },
          ],
          patterns: [
            {
              // Ścieżka do źródeł pakietu omija `exports` (i granicę fasad).
              regex: "(^|/)packages/(core|db)/",
              message:
                "Importuj z wejść pakietu (@sano/core, @sano/core/web), nie ze ścieżki do źródeł.",
            },
          ],
        },
      ],
      // Dynamiczny import omija `no-restricted-imports`, a w runtime by zadziałał.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression[source.value=/^@sano\\/(core\\/admin|db)/]",
          message: "Ta aplikacja nie importuje fasady drugiej aplikacji ani bazy (ADR 004).",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
