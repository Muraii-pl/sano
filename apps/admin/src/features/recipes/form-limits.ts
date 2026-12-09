import "server-only";
import {
  MAX_RECIPE_MINUTES,
  MAX_SERVINGS,
  RECIPE_LINE_MAX_LENGTH,
  RECIPE_LIST_LIMITS,
  RECIPE_IMAGE_INPUT_TYPES,
  RECIPE_IMAGE_MAX_BYTES,
  RECIPE_NAME_MAX_LENGTH,
} from "@sano/core";
import type { RecipeFormLimits } from "./recipe-form";
import type { RecipeImageLimits } from "./recipe-image-form";

/** Limity z domeny dla atrybutów pól (klient nie importuje `@sano/core`). */
export const RECIPE_FORM_LIMITS: RecipeFormLimits = {
  nameMaxLength: RECIPE_NAME_MAX_LENGTH,
  maxMinutes: MAX_RECIPE_MINUTES,
  maxServings: MAX_SERVINGS,
  lineMaxLength: RECIPE_LINE_MAX_LENGTH,
  ...RECIPE_LIST_LIMITS,
};

/** Limity pliku zdjęcia: przeglądarka zatrzymuje zły plik przed wysłaniem (ostatecznie use case). */
export const RECIPE_IMAGE_LIMITS: RecipeImageLimits = {
  maxBytes: RECIPE_IMAGE_MAX_BYTES,
  types: RECIPE_IMAGE_INPUT_TYPES,
};
