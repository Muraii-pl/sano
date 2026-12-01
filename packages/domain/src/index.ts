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
  RECIPE_STATUSES,
  RECIPE_NAME_MAX_LENGTH,
  RECIPE_LINE_MAX_LENGTH,
  LISTED_RECIPE_STATUS,
  MAX_RECIPE_MINUTES,
  type RecipeProps,
  type RecipeDetails,
  type RecipeStatus,
  type RecipeIngredient,
  type IngredientSubstitute,
} from "./recipes/recipe";
export {
  checkRecipeProducts,
  recipePublicationIssues,
  type RecipeProductIssue,
} from "./recipes/recipe-products";
export {
  checkSubstituteKcal,
  MIN_SUBSTITUTE_KCAL_DIFFERENCE,
  type SubstituteKcal,
  type KcalAmount,
} from "./recipes/substitute-kcal";
export { nutritionPerServing, type NutritionLine } from "./recipes/nutrition-preview";
export { RecipeGroup, RECIPE_GROUP_NAME_MAX_LENGTH } from "./recipes/recipe-group";
export type {
  RecipeRepository,
  RecipeGroupRepository,
  RecipeFilter,
} from "./recipes/recipe-repository";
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
