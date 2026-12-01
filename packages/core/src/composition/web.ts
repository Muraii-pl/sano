import { createPublishedRecipes } from "../application/recipes/published-recipes-module";
import { createRecipeGroupsReading } from "../application/recipes/recipe-groups-reading-module";
import type { Repositories } from "../application/repositories";
import { sharedRepositories } from "./repositories";

/**
 * Fasada aplikacji użytkownika: tylko odczyt opublikowanych przepisów i listy grup.
 * Bez zapisu i bez danych admina (szkice, katalog, ustawienia): nie ma ich w typie fasady
 * i nie są nawet ładowane (osobne pliki modułów). Importy fasady admina blokuje ESLint w web.
 */
export function createWebCore(repositories: Repositories) {
  return {
    recipes: createPublishedRecipes(repositories),
    recipeGroups: createRecipeGroupsReading(repositories),
  };
}

export type WebCore = ReturnType<typeof createWebCore>;

let webCore: WebCore | undefined;

export function getWebCore(): WebCore {
  webCore ??= createWebCore(sharedRepositories());
  return webCore;
}
