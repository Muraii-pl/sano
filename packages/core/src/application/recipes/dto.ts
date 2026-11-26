import type { NutritionValues } from "@sano/domain";

/** DTO zwracane do UI: zwykłe obiekty, bez klas domenowych i bez zaokrągleń. */

export interface RecipeSummaryDto {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  imageUrl?: string;
  totalTimeMinutes: number;
  nutritionPerServing: NutritionValues;
}

export interface RecipeIngredientDto {
  ingredientId: string;
  productName: string;
  grams: number;
  measure?: { name: string; quantity: number };
  nutritionPer100g: NutritionValues;
  isSubstitute: boolean;
  substitutes: { id: string; productName: string; grams: number; nutritionPer100g: NutritionValues }[];
}

export interface RecipeDetailsDto {
  id: string;
  name: string;
  groupName: string;
  imageUrl?: string;
  prepTimeMinutes: number;
  totalTimeMinutes: number;
  baseServings: number;
  servings: number;
  nutritionPerServing: NutritionValues;
  ingredients: RecipeIngredientDto[];
  steps: string[];
  tips: string[];
}

export interface RecipeGroupDto {
  id: string;
  name: string;
}
