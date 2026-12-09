import type { RecipeImageReader } from "../application/recipe-images";
import {
  createS3Client,
  S3RecipeImageReader,
  type S3Settings,
} from "../infrastructure/storage/s3-recipe-image-reader";

/**
 * Ustawienia magazynu zdjęć ze zmiennych środowiskowych (ADR 008). Każda aplikacja ma własny
 * klucz: `S3_WEB_*` (tylko odczyt) albo `S3_ADMIN_*` (odczyt i zapis). Brak zmiennej to błąd przy
 * pierwszym użyciu, nie przy imporcie: `next build` nie zna sekretów.
 */
export function s3Settings(role: "WEB" | "ADMIN"): S3Settings {
  return {
    endpoint: requiredEnv("S3_ENDPOINT"),
    region: requiredEnv("S3_REGION"),
    bucket: requiredEnv("S3_BUCKET"),
    accessKeyId: requiredEnv(`S3_${role}_ACCESS_KEY_ID`),
    secretAccessKey: requiredEnv(`S3_${role}_SECRET_ACCESS_KEY`),
  };
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Brak zmiennej środowiskowej ${name} (pnpm storage:env, ADR 008)`);
  return value;
}

/** Odczyt dla web: klient powstaje przy pierwszym pliku. */
export function lazyWebImageReader(): RecipeImageReader {
  let reader: RecipeImageReader | undefined;
  return {
    read(fileName) {
      reader ??= (() => {
        const settings = s3Settings("WEB");
        return new S3RecipeImageReader(createS3Client(settings), settings.bucket);
      })();
      return reader.read(fileName);
    },
  };
}
