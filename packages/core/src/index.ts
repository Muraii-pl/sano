import "server-only";

// Fasady są w osobnych wejściach: `@sano/core/web` (getWebCore) i `@sano/core/admin`
// (getAdminCore). Tutaj tylko to, co wspólne: błędy, stałe z domeny i typy DTO.
export {
  ConflictError,
  NotFoundError,
  ValidationError,
  type NotFoundResource,
} from "./application/errors";
/** Złe wejście use case'a (walidacja zod). Eksport stąd, żeby aplikacje nie zależały od zod. */
export { ZodError } from "zod";
export {
  DomainError,
  MAX_SERVINGS,
  PRODUCT_STATUSES,
  PRODUCT_NAME_MAX_LENGTH,
  MEASURE_NAME_MAX_LENGTH,
  MAX_KCAL_PER_100G,
  MIN_KCAL_DIFFERENCE,
  MIN_SUBSTITUTE_KCAL_DIFFERENCE,
  RECIPE_GROUP_NAME_MAX_LENGTH,
  RECIPE_NAME_MAX_LENGTH,
  RECIPE_LINE_MAX_LENGTH,
  PROFILE_NAME_MAX_LENGTH,
  MEAL_NAME_MAX_LENGTH,
  MIN_DAILY_KCAL_GOAL,
  MAX_DAILY_KCAL_GOAL,
  MIN_MEALS_PER_DAY,
  MAX_MEALS_PER_DAY,
  MEAL_TIME_KINDS,
  MIN_PLAN_DATE,
  MAX_PLAN_DATE,
  MAX_RECIPE_MINUTES,
  RECIPE_IMAGE_MAX_BYTES,
  RECIPE_IMAGE_INPUT_TYPES,
  SHOPPING_LIST_MAX_DAYS,
  SHOPPING_LIST_MAX_SERVINGS,
} from "@sano/domain";
export type * from "./application/recipes/dto";
export type { ListRecipesInput } from "./application/recipes/list-recipes";
export type { GetRecipeDetailsInput } from "./application/recipes/get-recipe-details";
export type { RecipeDetailsInput } from "./application/recipes/recipe-input";
export { RECIPE_LIST_LIMITS } from "./application/recipes/recipe-limits";
export type * from "./application/catalog/dto";
export type * from "./application/settings/dto";
export type { ListProductsInput } from "./application/catalog/list-products";
export type { ProductDetailsInput, ProductIdInput } from "./application/catalog/product-input";
export type { UpdateProductInput } from "./application/catalog/save-product";
export type {
  CreateMeasureUnitInput,
  MeasureUnitIdInput,
  RenameMeasureUnitInput,
} from "./application/catalog/measure-units";
export type { UpdateSettingsInput } from "./application/settings/settings-use-cases";
export type {
  CreateRecipeGroupInput,
  RecipeGroupIdInput,
  RenameRecipeGroupInput,
} from "./application/recipes/recipe-groups";
export type * from "./application/meal-planning/dto";
export type * from "./application/meal-planning/offline-dto";
export type { ProfileDetailsInput } from "./application/meal-planning/profile-input";
export type { UpdateProfileInput } from "./application/meal-planning/profiles";
/** Wartości odżywcze w DTO (kcal, białko, tłuszcze, węglowodany). */
export type { NutritionValues } from "@sano/domain";
