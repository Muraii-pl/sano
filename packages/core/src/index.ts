import "server-only";

// Fasady są w osobnych wejściach: `@sano/core/web` (getWebCore) i `@sano/core/admin`
// (getAdminCore). Tutaj tylko to, co wspólne: błędy, stałe z domeny i typy DTO.
export { ConflictError, NotFoundError, ValidationError } from "./application/errors";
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
  MAX_RECIPE_MINUTES,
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
