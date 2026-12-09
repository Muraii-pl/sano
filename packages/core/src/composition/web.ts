import { zonedClock } from "../application/meal-planning/clock";
import {
  createDayPlanning,
  createProfiles,
} from "../application/meal-planning/meal-planning-module";
import { createPublishedRecipes } from "../application/recipes/published-recipes-module";
import { createRecipeGroupsReading } from "../application/recipes/recipe-groups-reading-module";
import type { RecipeImageReader } from "../application/recipe-images";
import type { Repositories } from "../application/repositories";
import { lazyWebImageReader } from "./image-storage";
import { sharedRepositories } from "./repositories";

/** Strefa „dziś” (ADR 005): serwer w Dockerze ma zwykle UTC. */
const DEFAULT_TIME_ZONE = "Europe/Warsaw";

/**
 * Fasada aplikacji użytkownika: odczyt opublikowanych przepisów i grup oraz planowanie posiłków
 * (profile, dzisiejszy plan; zapis tylko w tym kontekście, ADR 005). Bez katalogu, zarządzania
 * przepisami i ustawień: nie ma ich w typie fasady i nie są ładowane. Importy fasady admina
 * blokuje ESLint w web.
 */
export function createWebCore(
  repositories: Repositories,
  images: RecipeImageReader,
  timeZone = DEFAULT_TIME_ZONE,
) {
  return {
    recipes: createPublishedRecipes(repositories, images),
    recipeGroups: createRecipeGroupsReading(repositories),
    profiles: createProfiles(repositories),
    day: createDayPlanning(repositories, zonedClock(timeZone)),
  };
}

export type WebCore = ReturnType<typeof createWebCore>;

let webCore: WebCore | undefined;

export function getWebCore(): WebCore {
  webCore ??= createWebCore(
    sharedRepositories(),
    lazyWebImageReader(),
    process.env.APP_TIME_ZONE || DEFAULT_TIME_ZONE,
  );
  return webCore;
}
