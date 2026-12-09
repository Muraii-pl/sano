import {
  RECIPE_IMAGE_MAX_BYTES,
  isRecipeImageInputType,
  type Recipe,
  type RecipeId,
  type RecipeRepository,
} from "@sano/domain";
import { z } from "zod";
import { formatMegabytes } from "../../presentation/format";
import { NotFoundError, ValidationError } from "../errors";
import type { RecipeImageStore } from "../recipe-images";
import { recipeIdInput, type RecipeIdInput } from "./recipe-input";

export const setRecipeImageInput = recipeIdInput.extend({
  /** Typ z przeglądarki (`File.type`). Prawdziwy format sprawdza jeszcze obróbka. */
  type: z.string(),
  bytes: z.instanceof(Uint8Array),
});
export type SetRecipeImageInput = z.input<typeof setRecipeImageInput>;

async function load(recipes: RecipeRepository, recipeId: string): Promise<Recipe> {
  const recipe = await recipes.findById(recipeId as RecipeId);
  if (!recipe) throw new NotFoundError("Przepis", recipeId);
  return recipe;
}

/**
 * Usuwa pliki, które nie są już potrzebne. Błąd usuwania nie cofa zapisu (przepis wskazuje już
 * właściwe zdjęcie), więc zostaje tylko osierocony plik (ADR 008).
 */
export async function removeRecipeImageQuietly(
  images: RecipeImageStore,
  imageUrl: string | undefined,
) {
  if (!imageUrl) return;
  await images.remove(imageUrl).catch((error: unknown) => {
    console.error(`Nie udało się usunąć zdjęcia ${imageUrl}`, error);
  });
}

/**
 * Use case: nowe zdjęcie potrawy albo podmiana (szkic i opublikowany). Kolejność: zapis nowych
 * plików → zmiana adresu przy przepisie (tylko jeśli nikt go w międzyczasie nie zmienił) →
 * usunięcie starych plików. Przy konflikcie usuwa nowe pliki. Plik i baza nie są w jednej
 * transakcji, ale przepis nigdy nie wskazuje na brakujący plik (ADR 008).
 */
export class SetRecipeImage {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly images: RecipeImageStore,
  ) {}

  async execute(rawInput: SetRecipeImageInput): Promise<{ imageUrl: string }> {
    const input = setRecipeImageInput.parse(rawInput);
    if (input.bytes.length === 0) throw new ValidationError({ image: "Wybierz plik ze zdjęciem" });
    if (!isRecipeImageInputType(input.type)) {
      throw new ValidationError({ image: "Obsługiwane formaty: JPEG, PNG, WebP" });
    }
    if (input.bytes.length > RECIPE_IMAGE_MAX_BYTES) {
      throw new ValidationError({
        image: `Zdjęcie może mieć najwyżej ${formatMegabytes(RECIPE_IMAGE_MAX_BYTES)}`,
      });
    }
    const recipe = await load(this.recipes, input.recipeId);
    // Reguła domeny przed obróbką, żeby dla archiwalnego przepisu nie powstały pliki w magazynie.
    recipe.assertImageChangeable();
    // Każde wgranie ma własne pliki (nowa nazwa), więc sprzątanie nie trafi w obecne zdjęcie.
    const imageUrl = await this.images.save(recipe.id, input.bytes);
    const changed = recipe.changeImage(imageUrl);
    try {
      await this.recipes.changeImage(recipe.id, recipe.imageUrl, changed.imageUrl);
    } catch (error) {
      await removeRecipeImageQuietly(this.images, imageUrl);
      throw error;
    }
    await removeRecipeImageQuietly(this.images, recipe.imageUrl);
    return { imageUrl };
  }
}

/** Use case: usunięcie zdjęcia potrawy (szkic i opublikowany). Najpierw adres, potem pliki. */
export class RemoveRecipeImage {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly images: RecipeImageStore,
  ) {}

  async execute(rawInput: RecipeIdInput): Promise<void> {
    const { recipeId } = recipeIdInput.parse(rawInput);
    const recipe = await load(this.recipes, recipeId);
    const changed = recipe.changeImage(undefined);
    if (recipe.imageUrl === undefined) return;
    await this.recipes.changeImage(recipe.id, recipe.imageUrl, changed.imageUrl);
    await removeRecipeImageQuietly(this.images, recipe.imageUrl);
  }
}
