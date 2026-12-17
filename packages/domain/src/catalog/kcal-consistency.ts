import { invariant } from "../shared/domain-error";
import type { NutritionValues } from "../shared/nutrition";

/** Współczynniki Atwatera: kcal na gram makroskładnika (też w tekstach admina, przez `formatKcalPerGram` w `@sano/core/format`). */
export const KCAL_PER_GRAM = { protein: 4, fat: 9, carbs: 4 } as const;

/**
 * Poniżej tej różnicy nie ostrzegamy, nawet gdy procentowo jest duża: przy warzywach (np. 17 vs 13 kcal)
 * błonnik i zaokrąglenia na etykiecie dają kilkadziesiąt procent bez żadnej pomyłki.
 */
export const MIN_KCAL_DIFFERENCE = 10;

export interface KcalConsistency {
  /** Kcal wyliczone z makro (4/9/4). */
  readonly expectedKcal: number;
  /** Wpisane kcal minus wyliczone (dodatnie: wpisano więcej). */
  readonly difference: number;
  /** |różnica| / wyliczone, np. 0,2 = 20%. Gdy wyliczone to 0, a różnica nie: `Infinity`. */
  readonly deviation: number;
  readonly consistent: boolean;
}

/**
 * Czy wpisane kcal zgadzają się z makro. Wynik to ostrzeżenie dla admina, nie blokada zapisu:
 * błonnik, alkohol czy poliole dają uczciwe różnice.
 * @param tolerance dopuszczalne odchylenie jako ułamek (0,15 = 15%), z ustawień aplikacji.
 */
export function checkKcalConsistency(
  nutrition: NutritionValues,
  tolerance: number,
): KcalConsistency {
  invariant(
    Number.isFinite(tolerance) && tolerance >= 0,
    `Niepoprawny próg tolerancji: ${tolerance}`,
  );
  const expectedKcal =
    nutrition.protein * KCAL_PER_GRAM.protein +
    nutrition.fat * KCAL_PER_GRAM.fat +
    nutrition.carbs * KCAL_PER_GRAM.carbs;
  const difference = nutrition.kcal - expectedKcal;
  const absolute = Math.abs(difference);
  const deviation = expectedKcal > 0 ? absolute / expectedKcal : absolute > 0 ? Infinity : 0;
  return {
    expectedKcal,
    difference,
    deviation,
    consistent: absolute < MIN_KCAL_DIFFERENCE || deviation <= tolerance,
  };
}
