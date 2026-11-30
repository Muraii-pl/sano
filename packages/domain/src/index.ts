// Shared kernel
export { DomainError, invariant } from "./shared/domain-error";
export type * from "./shared/ids";
export { Grams } from "./shared/grams";
export { Servings, MAX_SERVINGS } from "./shared/servings";
export { Nutrition, type NutritionValues } from "./shared/nutrition";

// Catalog
export {
  Product,
  PRODUCT_STATUSES,
  PRODUCT_NAME_MAX_LENGTH,
  MAX_KCAL_PER_100G,
  type ProductProps,
  type ProductDetails,
  type ProductStatus,
  type HouseholdMeasure,
} from "./catalog/product";
export { MeasureUnit, MEASURE_NAME_MAX_LENGTH } from "./catalog/measure-unit";
export type { MeasureUnitRepository } from "./catalog/measure-unit-repository";
export {
  checkKcalConsistency,
  MIN_KCAL_DIFFERENCE,
  type KcalConsistency,
} from "./catalog/kcal-consistency";
export type { ProductRepository, ProductFilter, ProductUsage } from "./catalog/product-repository";

// Recipes
export {
  Recipe,
  type RecipeProps,
  type RecipeIngredient,
  type IngredientSubstitute,
} from "./recipes/recipe";
export {
  RecipeGroup,
  RECIPE_GROUP_NAME_MAX_LENGTH,
  sortRecipeGroups,
  moveRecipeGroup,
  type MoveDirection,
} from "./recipes/recipe-group";
export type { RecipeRepository, RecipeGroupRepository } from "./recipes/recipe-repository";
export {
  scaleRecipe,
  type ScaledRecipe,
  type ScaledIngredient,
  type ScaledAmount,
} from "./recipes/portion-calculator";

// Meal planning
export {
  DayPlan,
  type DayPlanProps,
  type MealSlot,
  MIN_MEALS_PER_DAY,
  MAX_MEALS_PER_DAY,
} from "./meal-planning/day-plan";
export type { DayPlanRepository } from "./meal-planning/day-plan-repository";

// Settings
export { AppSettings, DEFAULT_APP_SETTINGS, type AppSettingsValues } from "./settings/app-settings";
export type { SettingsRepository } from "./settings/settings-repository";
