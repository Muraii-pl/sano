import { z } from "zod";
import type { RecipeImageReader, StoredRecipeImage } from "../recipe-images";

const readRecipeImageInput = z.object({ fileName: z.string().min(1).max(200) });

/**
 * Use case: plik zdjęcia do wysłania przeglądarce (Route Handler `/zdjecia/[plik]`, web i admin).
 * Nie sprawdza statusu przepisu: nazwa zawiera losowy identyfikator wgrania, więc nie da się jej
 * zgadnąć, a zdjęcie
 * szkicu musi być widoczne w adminie. `null` = 404.
 */
export class ReadRecipeImage {
  constructor(private readonly images: RecipeImageReader) {}

  async execute(input: { fileName: string }): Promise<StoredRecipeImage | null> {
    const { fileName } = readRecipeImageInput.parse(input);
    return this.images.read(fileName);
  }
}
