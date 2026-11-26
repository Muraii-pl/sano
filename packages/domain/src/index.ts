// Shared kernel
export { DomainError, invariant } from "./shared/domain-error";
export type * from "./shared/ids";
export { Grams } from "./shared/grams";
export { Servings, MAX_SERVINGS } from "./shared/servings";
export { Nutrition, type NutritionValues } from "./shared/nutrition";

// Catalog
export { Product, type ProductProps, type HouseholdMeasure } from "./catalog/product";
export type { ProductRepository } from "./catalog/product-repository";

// Recipes
export {
  Recipe,
  type RecipeProps,
  type RecipeIngredient,
  type IngredientSubstitute,
} from "./recipes/recipe";
export type { RecipeGroup } from "./recipes/recipe-group";
export type { RecipeRepository, RecipeGroupRepository } from "./recipes/recipe-repository";
export {
  scaleRecipe,
  type ScaledRecipe,
  type ScaledIngredient,
  type SubstituteSelection,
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
