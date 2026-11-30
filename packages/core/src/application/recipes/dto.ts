import type { NutritionValues } from "@sano/domain";

/** DTO zwracane do UI: zwykłe obiekty, bez klas domenowych i bez zaokrągleń. */

export interface RecipeSummaryDto {
  id: string;
  name: string;
  /** Grupy przepisu po nazwie (co najmniej jedna). */
  groups: { id: string; name: string }[];
  imageUrl?: string;
  totalTimeMinutes: number;
  nutritionPerServing: NutritionValues;
}

/** Ilość produktu przeliczona na wybraną liczbę porcji. */
export interface AmountDto {
  productName: string;
  grams: number;
  measure?: { name: string; quantity: number };
  nutritionPer100g: NutritionValues;
  /** Makro dla tej ilości. */
  nutrition: NutritionValues;
}

export interface RecipeIngredientDto extends AmountDto {
  ingredientId: string;
  /** Zamienniki do podglądu, przeliczone tak samo jak składnik. Nie wchodzą do makro przepisu. */
  substitutes: AmountDto[];
}

export interface RecipeDetailsDto {
  id: string;
  name: string;
  /** Nazwy grup przepisu, po nazwie. */
  groupNames: string[];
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
  /** Ile przepisów jest w grupie (niepustej nie można usunąć). */
  recipeCount: number;
}
