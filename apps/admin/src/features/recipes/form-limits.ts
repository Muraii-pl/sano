import "server-only";
import {
  MAX_RECIPE_MINUTES,
  MAX_SERVINGS,
  RECIPE_LINE_MAX_LENGTH,
  RECIPE_LIST_LIMITS,
  RECIPE_NAME_MAX_LENGTH,
} from "@sano/core";
import type { RecipeFormLimits } from "./recipe-form";

/** Limity z domeny dla atrybutów pól (klient nie importuje `@sano/core`). */
export const RECIPE_FORM_LIMITS: RecipeFormLimits = {
  nameMaxLength: RECIPE_NAME_MAX_LENGTH,
  maxMinutes: MAX_RECIPE_MINUTES,
  maxServings: MAX_SERVINGS,
  lineMaxLength: RECIPE_LINE_MAX_LENGTH,
  ...RECIPE_LIST_LIMITS,
};
