import type { RecipeImageReader } from "../recipe-images";
import type { Repositories } from "../repositories";
import { GetRecipeDetails } from "./get-recipe-details";
import { ListRecipes } from "./list-recipes";
import { ReadRecipeImage } from "./read-recipe-image";

/**
 * Kontekst przepisów, część aplikacji użytkownika: odczyt przepisów widocznych w aplikacji
 * (opublikowane; archiwalne tylko pod adresem). Osobny plik, żeby fasada web nie ładowała
 * use case'ów admina (`recipe-administration-module.ts`).
 */
export function createPublishedRecipes(
  { recipes, recipeGroups, products }: Pick<Repositories, "recipes" | "recipeGroups" | "products">,
  images: RecipeImageReader,
) {
  return {
    list: new ListRecipes(recipes, recipeGroups, products),
    details: new GetRecipeDetails(recipes, recipeGroups, products),
    /** Plik zdjęcia potrawy (tylko odczyt, ADR 008). */
    image: { read: new ReadRecipeImage(images) },
  };
}
