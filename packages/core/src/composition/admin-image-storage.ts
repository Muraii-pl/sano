import type { RecipeImageStore } from "../application/recipe-images";
import { S3RecipeImageStore } from "../infrastructure/storage/s3-recipe-image-store";
import { createS3Client } from "../infrastructure/storage/s3-recipe-image-reader";
import { s3Settings } from "./image-storage";

/**
 * Magazyn zdjęć admina (odczyt, zapis i obróbka `sharp`). Osobny plik niż odczyt web, żeby fasada
 * web nie ładowała `sharp`. Klient powstaje przy pierwszym użyciu.
 */
export function lazyAdminImageStore(): RecipeImageStore {
  let store: RecipeImageStore | undefined;
  const get = () => {
    if (!store) {
      const settings = s3Settings("ADMIN");
      store = new S3RecipeImageStore(createS3Client(settings), settings.bucket);
    }
    return store;
  };
  return {
    read: (fileName) => get().read(fileName),
    save: (recipeId, image) => get().save(recipeId, image),
    remove: (imageUrl) => get().remove(imageUrl),
  };
}
