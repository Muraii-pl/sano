// Osobny punkt wejścia bez "server-only": tryb offline tygodnia w przeglądarce (ADR 011).
// Ekran przepisu z migawki na wybraną liczbę porcji (te same reguły domeny co serwer), format
// migawki i kolejki zmian oraz stałe domeny potrzebne widokom wspólnym dla online i offline.
export { offlineRecipeDetails } from "./application/recipes/offline-recipe";
export type {
  OfflineAmountDataDto,
  OfflineIngredientDataDto,
  OfflineProductDto,
  OfflineRecipeDataDto,
  OfflineRecipeDto,
} from "./application/recipes/offline-recipe";
export {
  MAX_PLAN_DATE,
  MAX_SERVINGS,
  MIN_PLAN_DATE,
  SHOPPING_LIST_MAX_SERVINGS,
  canMarkEatenOn,
  isPlanDate,
} from "@sano/domain";
export {
  offlineDay,
  offlineWeek,
  todayOnDevice,
  withOfflineChanges,
} from "./application/meal-planning/offline-view";
export {
  OFFLINE_SCHEMA_VERSION,
  OFFLINE_SYNC_MAX_CHANGES,
} from "./application/meal-planning/offline-dto";
export type * from "./application/meal-planning/offline-dto";
