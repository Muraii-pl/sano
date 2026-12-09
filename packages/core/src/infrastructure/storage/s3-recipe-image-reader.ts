import { GetObjectCommand, NoSuchKey, S3Client } from "@aws-sdk/client-s3";
import type { RecipeImageReader, StoredRecipeImage } from "../../application/recipe-images";
import { parseRecipeImageFileName } from "../../presentation/recipe-image";

/** Połączenie z magazynem S3 (Garage, ADR 008). Klucz decyduje o prawach: web czyta, admin też pisze. */
export interface S3Settings {
  readonly endpoint: string;
  readonly region: string;
  readonly bucket: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
}

export function createS3Client(settings: S3Settings): S3Client {
  return new S3Client({
    endpoint: settings.endpoint,
    region: settings.region,
    // Garage: adresy w ścieżce (`/bucket/klucz`), bez subdomen bucketu.
    forcePathStyle: true,
    credentials: {
      accessKeyId: settings.accessKeyId,
      secretAccessKey: settings.secretAccessKey,
    },
    // Sumy kontrolne tylko tam, gdzie wymaga ich API (DeleteObjects): domyślne „zawsze” w nowszym
    // SDK dodaje nagłówki, których serwery zgodne z S3 nie muszą znać.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

/** Odczyt plików zdjęć z bucketu. Nazwa spoza schematu (`../`, inne rozszerzenie) nie trafia do S3. */
export class S3RecipeImageReader implements RecipeImageReader {
  constructor(
    protected readonly client: S3Client,
    protected readonly bucket: string,
  ) {}

  async read(fileName: string): Promise<StoredRecipeImage | null> {
    if (!parseRecipeImageFileName(fileName)) return null;
    try {
      const object = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: fileName }),
      );
      if (!object.Body) return null;
      return {
        bytes: await object.Body.transformToByteArray(),
        contentType: object.ContentType ?? "image/webp",
      };
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }
}
