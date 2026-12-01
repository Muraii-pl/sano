import { invariant } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type { Nutrition } from "../shared/nutrition";

/** Produkt w ilości z przepisu: wartości na 100 g i gramy. */
export interface KcalAmount {
  readonly nutritionPer100g: Nutrition;
  readonly grams: Grams;
}

/**
 * Poniżej tej różnicy nie ostrzegamy, nawet gdy procentowo jest duża: przy przyprawach i małych
 * ilościach (np. 3 vs 5 kcal) procent nic nie mówi.
 */
export const MIN_SUBSTITUTE_KCAL_DIFFERENCE = 10;

export interface SubstituteKcal {
  /** Kcal składnika dla jego gramatury w przepisie. */
  readonly ingredientKcal: number;
  /** Kcal zamiennika dla jego gramatury w przepisie. */
  readonly substituteKcal: number;
  /** Zamiennik minus składnik (dodatnie: zamiennik ma więcej kcal). */
  readonly difference: number;
  /** |różnica| / kcal składnika, np. 0,2 = 20%. Gdy składnik ma 0 kcal, a różnica nie: `Infinity`. */
  readonly deviation: number;
  readonly similar: boolean;
}

/**
 * Czy zamiennik w podanej ilości ma podobną kaloryczność jak składnik w swojej ilości.
 * Ostrzeżenie dla admina (zamiennik nie wpływa na makro przepisu), nie blokada zapisu.
 * @param tolerance dopuszczalne odchylenie jako ułamek (0,1 = 10%), z ustawień aplikacji.
 */
export function checkSubstituteKcal(
  ingredient: KcalAmount,
  substitute: KcalAmount,
  tolerance: number,
): SubstituteKcal {
  invariant(
    Number.isFinite(tolerance) && tolerance >= 0,
    `Niepoprawny próg tolerancji: ${tolerance}`,
  );
  const ingredientKcal = ingredient.nutritionPer100g.forAmount(ingredient.grams).kcal;
  const substituteKcal = substitute.nutritionPer100g.forAmount(substitute.grams).kcal;
  const difference = substituteKcal - ingredientKcal;
  const absolute = Math.abs(difference);
  const deviation = ingredientKcal > 0 ? absolute / ingredientKcal : absolute > 0 ? Infinity : 0;
  return {
    ingredientKcal,
    substituteKcal,
    difference,
    deviation,
    similar: absolute < MIN_SUBSTITUTE_KCAL_DIFFERENCE || deviation <= tolerance,
  };
}
