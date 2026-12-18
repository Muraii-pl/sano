import type { Product } from "../catalog/product";
import type { Recipe } from "../recipes/recipe";
import { scaleRecipe } from "../recipes/portion-calculator";
import type { ProductId, RecipeId } from "../shared/ids";
import { Nutrition } from "../shared/nutrition";
import { Servings } from "../shared/servings";
import type { DayPlan, MealState } from "./day-plan";

export interface DaySummary {
  /** Makro każdego posiłku z przepisem, na 1 porcję (klucz: pozycja). */
  readonly meals: ReadonlyMap<number, Nutrition>;
  /** Suma posiłków niepominiętych (zaplanowane + zjedzone). */
  readonly planned: Nutrition;
  /** Suma tylko zjedzonych („spożyte kcal”). */
  readonly eaten: Nutrition;
}

/**
 * Posiłek w planie to zawsze 1 porcja przepisu (decyzja 2026-12-02). Liczba porcji istnieje tylko
 * na ekranie przepisu, do policzenia składników do przygotowania, i nie wpływa na plan.
 */
export const MEAL_SERVINGS = Servings.of(1);

/**
 * Makro dnia: posiłek = makro 1 porcji przepisu (reguła `scaleRecipe`, zamienniki nie wchodzą).
 * Posiłek bez przepisu albo z przepisem, którego już nie ma, nie wlicza się. Bez zaokrągleń.
 */
export function summarizeDay(
  plan: DayPlan,
  recipes: ReadonlyMap<RecipeId, Recipe>,
  products: ReadonlyMap<ProductId, Product>,
): DaySummary {
  const meals = new Map<number, Nutrition>();
  const withRecipe: { state: MealState; nutrition: Nutrition }[] = [];
  for (const meal of plan.meals) {
    const recipe = meal.recipeId ? recipes.get(meal.recipeId) : undefined;
    if (!recipe) continue;
    const nutrition = scaleRecipe(recipe, MEAL_SERVINGS, products).totalNutrition;
    meals.set(meal.position, nutrition);
    withRecipe.push({ state: meal.state, nutrition });
  }
  return { meals, ...totalsByState(withRecipe) };
}

/**
 * Sumy dnia ze stanów posiłków z przepisem: zaplanowane = niepominięte (zaplanowane i zjedzone),
 * spożyte = zjedzone. Osobno od `summarizeDay`, żeby widok offline (ADR 011) przeliczał dzień po
 * zmianie stanu tą samą regułą, mając tylko makro posiłków z migawki.
 */
export function totalsByState(
  meals: Iterable<{ state: MealState; nutrition: Nutrition }>,
): Pick<DaySummary, "planned" | "eaten"> {
  let planned = Nutrition.zero();
  let eaten = Nutrition.zero();
  for (const { state, nutrition } of meals) {
    if (state !== "SKIPPED") planned = planned.add(nutrition);
    if (state === "EATEN") eaten = eaten.add(nutrition);
  }
  return { planned, eaten };
}
