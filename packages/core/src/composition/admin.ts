import { createCatalogModule } from "../application/catalog/catalog-module";
import { createRecipeAdministration } from "../application/recipes/recipe-administration-module";
import type { RecipeImageStore } from "../application/recipe-images";
import { createRecipeGroups } from "../application/recipes/recipe-groups-module";
import type { Repositories } from "../application/repositories";
import { createSettingsModule } from "../application/settings/settings-module";
import { lazyAdminImageStore } from "./admin-image-storage";
import { sharedRepositories } from "./repositories";

/**
 * Fasada panelu admina: katalog, zarządzanie przepisami, słownik grup i ustawienia.
 * `recipes.list` to lista admina (wszystkie statusy), nie lista z aplikacji użytkownika.
 */
export function createAdminCore(repositories: Repositories, images: RecipeImageStore) {
  return {
    catalog: createCatalogModule(repositories),
    recipes: createRecipeAdministration(repositories, images),
    recipeGroups: createRecipeGroups(repositories),
    settings: createSettingsModule(repositories),
  };
}

export type AdminCore = ReturnType<typeof createAdminCore>;

let adminCore: AdminCore | undefined;

export function getAdminCore(): AdminCore {
  adminCore ??= createAdminCore(sharedRepositories(), lazyAdminImageStore());
  return adminCore;
}
