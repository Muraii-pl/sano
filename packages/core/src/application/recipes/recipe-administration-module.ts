import type { Repositories } from "../repositories";
import { GetRecipeForm, ListRecipesForAdmin } from "./admin-recipes";
import { ArchiveRecipe, DeleteRecipe, PublishRecipe } from "./change-recipe-status";
import { CreateRecipe, UpdateRecipe } from "./save-recipe";

/**
 * Kontekst przepisów, część admina: wszystkie statusy, formularz, zapis i zmiany statusu.
 * Uwaga: `list` to tu `ListRecipesForAdmin` (wszystkie statusy, filtry), a w fasadzie web
 * `recipes.list` to `ListRecipes` (tylko opublikowane). Kontekst przepisów składa się z trzech
 * fabryk: `createPublishedRecipes`, `createRecipeAdministration`, `createRecipeGroups`.
 */
export function createRecipeAdministration({
  recipes,
  recipeGroups,
  products,
  settings,
}: Pick<Repositories, "recipes" | "recipeGroups" | "products" | "settings">) {
  return {
    list: new ListRecipesForAdmin(recipes, recipeGroups, products),
    form: new GetRecipeForm(recipes, recipeGroups, products, settings),
    create: new CreateRecipe(recipes, recipeGroups, products),
    update: new UpdateRecipe(recipes, recipeGroups, products),
    publish: new PublishRecipe(recipes, products),
    archive: new ArchiveRecipe(recipes),
    delete: new DeleteRecipe(recipes),
  };
}
