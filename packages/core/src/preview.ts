// Osobny punkt wejścia bez "server-only": podgląd makro i kcal zamienników w formularzu admina
// (komponenty klienckie). Same reguły domeny, tutaj tylko tekst z pól → liczby.
import {
  Grams,
  MAX_SERVINGS,
  Nutrition,
  checkSubstituteKcal,
  nutritionPerServing,
  type NutritionValues,
} from "@sano/domain";
import { parseDecimal } from "./application/form-input";
import type { SubstituteKcalDto } from "./application/recipes/dto";

/** Wiersz formularza: wartości wybranego produktu na 100 g (brak = produkt niewybrany) i gramy z pola. */
export interface PreviewAmount {
  nutritionPer100g?: NutritionValues;
  grams: string;
}

export interface NutritionPreview {
  perServing: NutritionValues;
  /** Wiersze pominięte, bo nie mają produktu albo poprawnych gramów. */
  skipped: number;
}

/** Dodatnia liczba z pola tekstowego (z przecinkiem) albo `undefined`. */
function positiveNumber(text: string): number | undefined {
  const value = parseDecimal(text);
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

function complete(row: PreviewAmount): { nutritionPer100g: NutritionValues; grams: number } | null {
  const grams = positiveNumber(row.grams);
  return row.nutritionPer100g && grams !== undefined
    ? { nutritionPer100g: row.nutritionPer100g, grams }
    : null;
}

/**
 * Makro na porcję z bieżących wierszy formularza (domena: `nutritionPerServing`). Niepełne wiersze
 * pomija i liczy. `null`, gdy liczba porcji jest niepoprawna (nie ma przez co dzielić).
 */
export function previewNutritionPerServing(
  rows: readonly PreviewAmount[],
  baseServings: string,
): NutritionPreview | null {
  const servings = parseDecimal(baseServings);
  if (typeof servings !== "number" || !Number.isInteger(servings)) return null;
  if (servings < 1 || servings > MAX_SERVINGS) return null;
  const lines = rows.map(complete);
  const valid = lines.filter((line) => line !== null);
  return {
    perServing: { ...nutritionPerServing(valid, servings) },
    skipped: lines.length - valid.length,
  };
}

/** Kcal zamiennika vs składnika (domena: `checkSubstituteKcal`); `null`, gdy któryś wiersz jest niepełny. */
export function previewSubstituteKcal(
  ingredient: PreviewAmount,
  substitute: PreviewAmount,
  tolerancePercent: number,
): SubstituteKcalDto | null {
  const a = complete(ingredient);
  const b = complete(substitute);
  if (!a || !b) return null;
  const check = checkSubstituteKcal(
    { nutritionPer100g: Nutrition.of(a.nutritionPer100g), grams: Grams.of(a.grams) },
    { nutritionPer100g: Nutrition.of(b.nutritionPer100g), grams: Grams.of(b.grams) },
    tolerancePercent / 100,
  );
  return {
    ingredientKcal: check.ingredientKcal,
    substituteKcal: check.substituteKcal,
    deviation: Number.isFinite(check.deviation) ? check.deviation : null,
    similar: check.similar,
    tolerancePercent,
  };
}
