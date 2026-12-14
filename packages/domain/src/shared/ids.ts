/** Typy identyfikatorów (branded), żeby nie pomylić np. RecipeId z ProductId. */
type Brand<T, B extends string> = T & { readonly __brand: B };

export type ProductId = Brand<string, "ProductId">;
export type HouseholdMeasureId = Brand<string, "HouseholdMeasureId">;
export type MeasureUnitId = Brand<string, "MeasureUnitId">;
export type RecipeId = Brand<string, "RecipeId">;
export type RecipeGroupId = Brand<string, "RecipeGroupId">;
export type RecipeSectionId = Brand<string, "RecipeSectionId">;
export type RecipeIngredientId = Brand<string, "RecipeIngredientId">;
export type IngredientSubstituteId = Brand<string, "IngredientSubstituteId">;
export type DayPlanId = Brand<string, "DayPlanId">;
export type MealSlotId = Brand<string, "MealSlotId">;
export type ProfileId = Brand<string, "ProfileId">;
export type ShoppingListId = Brand<string, "ShoppingListId">;
