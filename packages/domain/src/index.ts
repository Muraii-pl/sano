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
  isPlausiblePer100g,
  type ProductProps,
  type ProductDetails,
  type ProductStatus,
  type HouseholdMeasure,
} from "./catalog/product";
export { MeasureUnit, MEASURE_NAME_MAX_LENGTH } from "./catalog/measure-unit";
export type { MeasureUnitRepository } from "./catalog/measure-unit-repository";
export {
  checkKcalConsistency,
  KCAL_PER_GRAM,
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
  type RecipeSection,
  type IngredientSubstitute,
} from "./recipes/recipe";
export {
  RECIPE_IMAGE_MAX_BYTES,
  RECIPE_IMAGE_MAX_PIXELS,
  RECIPE_IMAGE_INPUT_TYPES,
  RECIPE_IMAGE_THUMB_SIZE,
  RECIPE_IMAGE_WIDTHS,
  RECIPE_IMAGE_FULL_WIDTH,
  isRecipeImageInputType,
  type RecipeImageInputType,
  type RecipeImageWidth,
} from "./recipes/recipe-image";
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
  GroupDeletionBlockers,
} from "./recipes/recipe-repository";
export {
  scaleRecipe,
  type ScaledRecipe,
  type ScaledIngredient,
  type ScaledSection,
  type ScaledAmount,
  scaleRecipeSteps,
  type ScaledStep,
  type ScaledStepSegment,
  type ScaledSteps,
} from "./recipes/portion-calculator";
export {
  parseStep,
  stepToText,
  checkStepReferences,
  stepReferenceBalance,
  MAIN_PART_NAME,
  type StepReferenceBalance,
  type StepReference,
  type StepSegment,
  type StepReferenceIssue,
} from "./recipes/recipe-step";

// Meal planning
export {
  MealTime,
  MEAL_TIME_KINDS,
  LAST_MINUTE_OF_DAY,
  type MealTimeKind,
  type MealTimeValues,
} from "./meal-planning/meal-time";
export {
  Profile,
  PROFILE_NAME_MAX_LENGTH,
  MEAL_NAME_MAX_LENGTH,
  MIN_DAILY_KCAL_GOAL,
  MAX_DAILY_KCAL_GOAL,
  MIN_MEALS_PER_DAY,
  MAX_MEALS_PER_DAY,
  type ProfileProps,
  type ProfileDetails,
  type TemplateMeal,
} from "./meal-planning/profile";
export {
  DayPlan,
  MEAL_STATES,
  canMarkEatenOn,
  type DayPlanProps,
  type MealSlot,
  type MealState,
} from "./meal-planning/day-plan";
export {
  MEAL_SERVINGS,
  summarizeDay,
  totalsByState,
  type DaySummary,
} from "./meal-planning/day-summary";
export {
  addDays,
  isCalendarDate,
  isPlanDate,
  weekOf,
  MIN_PLAN_DATE,
  MAX_PLAN_DATE,
} from "./meal-planning/calendar";
export {
  compareWithKcalGoal,
  KCAL_GOAL_TOLERANCE,
  type KcalGoalProgress,
  type KcalGoalStatus,
} from "./meal-planning/kcal-goal";
export type { ProfileRepository } from "./meal-planning/profile-repository";
export type { DayPlanRepository } from "./meal-planning/day-plan-repository";
export {
  ShoppingList,
  SHOPPING_LIST_MAX_DAYS,
  SHOPPING_LIST_MAX_SERVINGS,
  SHOPPING_DAYS_OPTIONS,
  choosableShoppingDays,
  shoppingDays,
  type ShoppingDaysOption,
  type ShoppingListAccess,
  type ShoppingListProps,
  type ShoppingListContentsKeys,
} from "./meal-planning/shopping-list";
export {
  buildShoppingList,
  type ShoppingListContents,
  type ShoppingRecipe,
  type ShoppingItem,
  type ShoppingItemSource,
} from "./meal-planning/shopping-list-contents";
export type { ShoppingListRepository } from "./meal-planning/shopping-list-repository";

// Settings
export { AppSettings, DEFAULT_APP_SETTINGS, type AppSettingsValues } from "./settings/app-settings";
export type { SettingsRepository } from "./settings/settings-repository";
