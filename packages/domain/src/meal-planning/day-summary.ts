import type { Product } from "../catalog/product";
import type { Recipe } from "../recipes/recipe";
import { scaleRecipe } from "../recipes/portion-calculator";
import type { ProductId, RecipeId } from "../shared/ids";
import { Nutrition } from "../shared/nutrition";
import type { DayPlan } from "./day-plan";

export interface DaySummary {
  /** Makro każdego posiłku z przepisem dla jego liczby porcji (klucz: pozycja). */
  readonly meals: ReadonlyMap<number, Nutrition>;
  /** Suma posiłków niepominiętych (zaplanowane + zjedzone). */
  readonly planned: Nutrition;
  /** Suma tylko zjedzonych („spożyte kcal”). */
  readonly eaten: Nutrition;
}

/**
 * Makro dnia: posiłek = makro przepisu dla jego porcji (reguła `scaleRecipe`, zamienniki nie
 * wchodzą). Posiłek bez przepisu albo z przepisem, którego już nie ma, nie wlicza się. Bez zaokrągleń.
 */
export function summarizeDay(
  plan: DayPlan,
  recipes: ReadonlyMap<RecipeId, Recipe>,
  products: ReadonlyMap<ProductId, Product>,
): DaySummary {
  const meals = new Map<number, Nutrition>();
  let planned = Nutrition.zero();
  let eaten = Nutrition.zero();
  for (const meal of plan.meals) {
    const recipe = meal.recipeId ? recipes.get(meal.recipeId) : undefined;
    if (!recipe) continue;
    const nutrition = scaleRecipe(recipe, meal.servings, products).totalNutrition;
    meals.set(meal.position, nutrition);
    if (meal.state !== "SKIPPED") planned = planned.add(nutrition);
    if (meal.state === "EATEN") eaten = eaten.add(nutrition);
  }
  return { meals, planned, eaten };
}
