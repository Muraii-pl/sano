/**
 * Limity list formularza przepisu (zod w `recipe-input.ts`, atrybuty i przyciski „Dodaj” w adminie).
 * Osobny plik bez zod: eksport z `@sano/core` nie ciągnie schematu formularza do każdej aplikacji.
 */
export const RECIPE_LIST_LIMITS = {
  maxIngredients: 50,
  maxSubstitutes: 10,
  maxLines: 30,
} as const;
