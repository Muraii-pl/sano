// Osobny punkt wejścia bez "server-only": podgląd makro, kcal zamienników i kcal produktu
// w formularzach admina (komponenty klienckie). Same reguły domeny, tutaj tylko tekst z pól → liczby.
import {
  Grams,
  MAX_SERVINGS,
  Nutrition,
  checkKcalConsistency,
  checkSubstituteKcal,
  isPlausiblePer100g,
  nutritionPerServing,
  type NutritionValues,
} from "@sano/domain";
import { parseDecimal } from "./application/form-input";
import { finiteOrNull, toKcalCheckDto } from "./application/catalog/kcal-check-dto";
import type { KcalCheckDto } from "./application/catalog/dto";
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

/**
 * Liczba z pola tekstowego (z przecinkiem) albo `undefined`. Zawsze nieujemna: minus odrzuca już
 * `parseDecimal` (tylko cyfry). `isFinite` łapie bardzo długi ciąg cyfr (`Infinity`).
 */
function fieldNumber(text: string): number | undefined {
  const value = parseDecimal(text);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Próg z ustawień w procentach. Niepoprawny (tylko ręczny wpis w bazie) wyłącza podgląd, zamiast
 * rzucać z domeny w trakcie renderu i wywracać cały formularz. */
function validTolerance(percent: number): boolean {
  return Number.isFinite(percent) && percent >= 0;
}

function complete(row: PreviewAmount): { nutritionPer100g: NutritionValues; grams: number } | null {
  const grams = fieldNumber(row.grams);
  return row.nutritionPer100g && grams !== undefined && grams > 0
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
  if (!a || !b || !validTolerance(tolerancePercent)) return null;
  const check = checkSubstituteKcal(
    { nutritionPer100g: Nutrition.of(a.nutritionPer100g), grams: Grams.of(a.grams) },
    { nutritionPer100g: Nutrition.of(b.nutritionPer100g), grams: Grams.of(b.grams) },
    tolerancePercent / 100,
  );
  return {
    ingredientKcal: check.ingredientKcal,
    substituteKcal: check.substituteKcal,
    deviation: finiteOrNull(check.deviation),
    similar: check.similar,
    tolerancePercent,
  };
}

/** Pola wartości odżywczych formularza produktu (tekst, jak wpisał admin). */
export interface ProductNutritionFields {
  kcal: string;
  protein: string;
  fat: string;
  carbs: string;
}

/**
 * Wpisane kcal vs wyliczone z makro (domena: `checkKcalConsistency`). `null`, gdy któreś pole jest
 * puste albo niepoprawne, albo wartości przekraczają limity produktu (`isPlausiblePer100g`):
 * wtedy błąd pokaże walidacja przy zapisie, a ostrzeżenie by mu przeczyło.
 */
export function previewProductKcal(
  fields: ProductNutritionFields,
  tolerancePercent: number,
): KcalCheckDto | null {
  const kcal = fieldNumber(fields.kcal);
  const protein = fieldNumber(fields.protein);
  const fat = fieldNumber(fields.fat);
  const carbs = fieldNumber(fields.carbs);
  if (kcal === undefined || protein === undefined || fat === undefined || carbs === undefined) {
    return null;
  }
  const values = { kcal, protein, fat, carbs };
  if (!isPlausiblePer100g(values) || !validTolerance(tolerancePercent)) return null;
  const check = checkKcalConsistency(values, tolerancePercent / 100);
  return toKcalCheckDto(check, kcal, tolerancePercent);
}
