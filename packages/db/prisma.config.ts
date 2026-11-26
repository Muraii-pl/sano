import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Lokalnie zmienne są w `.env` w roocie repo; w Dockerze przychodzą ze środowiska kontenera.
config({ path: "../../.env", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
