import { Grams } from "../shared/grams";
import { Nutrition, type NutritionValues } from "../shared/nutrition";
import { Servings } from "../shared/servings";

/** Wiersz składnika do podglądu: wartości produktu na 100 g i gramy dla bazowej liczby porcji. */
export interface NutritionLine {
  readonly nutritionPer100g: NutritionValues;
  readonly grams: number;
}

/**
 * Makro na porcję z wierszy składników, ta sama reguła co `scaleRecipe` (suma makro składników
 * dla ich gramów, podzielona przez liczbę porcji; zamienniki nie wchodzą). Wiersze ze wszystkich
 * części przepisu (główna i sekcje). Dla podglądu w trakcie edycji, zanim przepis da się zbudować
 * jako agregat. Bez zaokrągleń.
 */
export function nutritionPerServing(lines: readonly NutritionLine[], servings: number): Nutrition {
  const total = lines.reduce(
    (sum, line) => sum.add(Nutrition.of(line.nutritionPer100g).forAmount(Grams.of(line.grams))),
    Nutrition.zero(),
  );
  return total.scale(1 / Servings.of(servings).value);
}
