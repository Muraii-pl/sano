import {
  MAX_DAILY_KCAL_GOAL,
  MAX_MEALS_PER_DAY,
  MEAL_NAME_MAX_LENGTH,
  MEAL_TIME_KINDS,
  MIN_DAILY_KCAL_GOAL,
  MIN_MEALS_PER_DAY,
  PROFILE_NAME_MAX_LENGTH,
} from "@sano/domain";
import { z } from "zod";
import { numberError, parseDecimal } from "../form-input";

/**
 * Pola ekranu profilu. Granice ze stałych domeny, żeby błąd trafił do konkretnego pola
 * (`meals.2.timeTo`); te same reguły sprawdza domena (`Profile`, `MealTime`).
 */

/** „7:30” / „07:30” → minuty od północy; pusty tekst → brak. */
const clock = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z
    .string()
    .trim()
    .regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "Godzina w formacie GG:MM, np. 7:30")
    .transform((text) => {
      const [hours = 0, minutes = 0] = text.split(":").map(Number);
      return hours * 60 + minutes;
    })
    .optional(),
);

const templateMealInput = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Podaj nazwę posiłku")
      .max(MEAL_NAME_MAX_LENGTH, `Nazwa: najwyżej ${MEAL_NAME_MAX_LENGTH} znaków`),
    timeKind: z.enum(MEAL_TIME_KINDS, "Wybierz porę posiłku"),
    timeFrom: clock,
    timeTo: clock,
    groupId: z.uuid("Wybierz grupę przepisów"),
  })
  .superRefine((meal, ctx) => {
    const missing = (path: "timeFrom" | "timeTo", message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    if (meal.timeKind !== "ANY" && meal.timeFrom === undefined) {
      missing("timeFrom", meal.timeKind === "AT" ? "Podaj godzinę" : "Podaj początek przedziału");
    }
    if (meal.timeKind === "RANGE") {
      if (meal.timeTo === undefined) missing("timeTo", "Podaj koniec przedziału");
      else if (meal.timeFrom !== undefined && meal.timeTo <= meal.timeFrom) {
        missing("timeTo", "Koniec musi być później niż początek");
      }
    }
  })
  // Pola niepasujące do rodzaju pory (np. godzina przy „dowolnej porze”) pomijamy.
  .transform((meal) => ({
    ...meal,
    timeFrom: meal.timeKind === "ANY" ? undefined : meal.timeFrom,
    timeTo: meal.timeKind === "RANGE" ? meal.timeTo : undefined,
  }));

export const profileDetailsInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Podaj nazwę profilu")
    .max(PROFILE_NAME_MAX_LENGTH, `Nazwa: najwyżej ${PROFILE_NAME_MAX_LENGTH} znaków`),
  dailyKcalGoal: z.preprocess(
    parseDecimal,
    z
      .number({ error: numberError("Cel kcal", "2000") })
      .int("Cel kcal: podaj liczbę całkowitą")
      .min(MIN_DAILY_KCAL_GOAL, `Cel kcal: od ${MIN_DAILY_KCAL_GOAL} do ${MAX_DAILY_KCAL_GOAL}`)
      .max(MAX_DAILY_KCAL_GOAL, `Cel kcal: od ${MIN_DAILY_KCAL_GOAL} do ${MAX_DAILY_KCAL_GOAL}`),
  ),
  meals: z
    .array(templateMealInput)
    .min(MIN_MEALS_PER_DAY, "Dodaj co najmniej jeden posiłek")
    .max(MAX_MEALS_PER_DAY, `Najwyżej ${MAX_MEALS_PER_DAY} posiłków`),
});
export type ProfileDetailsInput = z.input<typeof profileDetailsInput>;

export const profileIdInput = z.object({ profileId: z.uuid() });
export type ProfileIdInput = z.input<typeof profileIdInput>;
