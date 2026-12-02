import "server-only";
import {
  MAX_DAILY_KCAL_GOAL,
  MAX_MEALS_PER_DAY,
  MEAL_NAME_MAX_LENGTH,
  MIN_DAILY_KCAL_GOAL,
  PROFILE_NAME_MAX_LENGTH,
} from "@sano/core";
import type { ProfileFormLimits } from "./profile-form";

/** Limity z domeny dla atrybutów pól (klient nie importuje `@sano/core`). */
export const PROFILE_FORM_LIMITS: ProfileFormLimits = {
  nameMaxLength: PROFILE_NAME_MAX_LENGTH,
  mealNameMaxLength: MEAL_NAME_MAX_LENGTH,
  minKcal: MIN_DAILY_KCAL_GOAL,
  maxKcal: MAX_DAILY_KCAL_GOAL,
  maxMeals: MAX_MEALS_PER_DAY,
};
