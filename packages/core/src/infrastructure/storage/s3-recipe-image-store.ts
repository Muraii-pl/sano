import { randomBytes } from "node:crypto";
import { DeleteObjectsCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import type { RecipeImageStore } from "../../application/recipe-images";
import {
  RECIPE_IMAGE_CACHE_CONTROL,
  RECIPE_IMAGE_UPLOAD_ID_LENGTH,
  recipeImageBaseName,
  recipeImageBaseNameFromUrl,
  recipeImageFileName,
  recipeImageFileNames,
  recipeImageUrl,
} from "../../presentation/recipe-image";
import { processRecipeImage } from "./recipe-image-processing";
import { S3RecipeImageReader } from "./s3-recipe-image-reader";

/** Odczyt i zapis zdjęć (admin, klucz z prawem zapisu). Obróbka `sharp` tylko tutaj. */
export class S3RecipeImageStore extends S3RecipeImageReader implements RecipeImageStore {
  async save(recipeId: string, image: Uint8Array): Promise<string> {
    const { variants } = await processRecipeImage(image);
    // Nowy identyfikator przy każdym wgraniu: sprzątanie niżej i w use case'ie usuwa tylko pliki
    // tego wgrania, nawet gdy to samo zdjęcie wgrano drugi raz albo równolegle.
    const uploadId = randomBytes(RECIPE_IMAGE_UPLOAD_ID_LENGTH / 2).toString("hex");
    const baseName = recipeImageBaseName(recipeId, uploadId);
    const results = await Promise.allSettled(
      variants.map(({ variant, bytes }) =>
        this.client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: recipeImageFileName(baseName, variant),
            Body: bytes,
            ContentType: "image/webp",
            CacheControl: RECIPE_IMAGE_CACHE_CONTROL,
          }),
        ),
      ),
    );
    const failed = results.find((result) => result.status === "rejected");
    if (failed) {
      // Niepełny komplet wersji nie może zostać: przepis i tak nie dostanie tego adresu (nazwa
      // jest tylko tego wgrania, więc nie dotyka obecnego zdjęcia przepisu).
      await this.removeBase(baseName).catch(() => undefined);
      throw failed.reason;
    }
    return recipeImageUrl(baseName);
  }

  async remove(imageUrl: string): Promise<void> {
    const baseName = recipeImageBaseNameFromUrl(imageUrl);
    if (baseName) await this.removeBase(baseName);
  }

  private async removeBase(baseName: string): Promise<void> {
    const { Errors } = await this.client.send(
      new DeleteObjectsCommand({
        Bucket: this.bucket,
        Delete: { Objects: recipeImageFileNames(baseName).map((Key) => ({ Key })), Quiet: true },
      }),
    );
    if (Errors && Errors.length > 0) {
      throw new Error(
        `Nie usunięto plików zdjęcia: ${Errors.map((e) => `${e.Key} (${e.Code})`).join(", ")}`,
      );
    }
  }
}
