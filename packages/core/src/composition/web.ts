import { zonedClock } from "../application/meal-planning/clock";
import {
  createDayPlanning,
  createOffline,
  createProfiles,
  createShopping,
} from "../application/meal-planning/meal-planning-module";
import { createPublishedRecipes } from "../application/recipes/published-recipes-module";
import { createRecipeGroupsReading } from "../application/recipes/recipe-groups-reading-module";
import type { RecipeImageReader } from "../application/recipe-images";
import type { Repositories } from "../application/repositories";
import type { ShoppingListEvents } from "../application/shopping-list-events";
import { lazyWebImageReader } from "./image-storage";
import { sharedRepositories } from "./repositories";
import { sharedShoppingListEvents } from "./shopping-list-events";

/** Strefa „dziś” (ADR 005): serwer w Dockerze ma zwykle UTC. */
const DEFAULT_TIME_ZONE = "Europe/Warsaw";

/**
 * Fasada aplikacji użytkownika: odczyt opublikowanych przepisów i grup oraz planowanie posiłków
 * (profile, plan dnia, lista zakupów, tryb offline; zapis tylko w tym kontekście, ADR 005). Bez katalogu, zarządzania
 * przepisami i ustawień: nie ma ich w typie fasady i nie są ładowane. Importy fasady admina
 * blokuje ESLint w web.
 */
export function createWebCore(
  repositories: Repositories,
  images: RecipeImageReader,
  events: ShoppingListEvents,
  timeZone = DEFAULT_TIME_ZONE,
) {
  const clock = zonedClock(timeZone);
  const day = createDayPlanning(repositories, clock, events);
  const shopping = createShopping(repositories, clock, events);
  return {
    recipes: createPublishedRecipes(repositories, images),
    recipeGroups: createRecipeGroupsReading(repositories),
    profiles: createProfiles(repositories),
    day,
    shopping,
    /** Tryb offline tygodnia: migawka i synchronizacja kolejki (ADR 011). */
    offline: createOffline(repositories, clock, day, shopping),
  };
}

export type WebCore = ReturnType<typeof createWebCore>;

let webCore: WebCore | undefined;

export function getWebCore(): WebCore {
  webCore ??= createWebCore(
    sharedRepositories(),
    lazyWebImageReader(),
    sharedShoppingListEvents(),
    process.env.APP_TIME_ZONE || DEFAULT_TIME_ZONE,
  );
  return webCore;
}
