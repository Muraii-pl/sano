import { invariant } from "../shared/domain-error";

/** Wynik dnia względem celu kcal. */
export const KCAL_GOAL_STATUSES = ["UNDER", "MET", "OVER"] as const;
export type KcalGoalStatus = (typeof KCAL_GOAL_STATUSES)[number];

/**
 * Cel jest „osiągnięty”, gdy różnica po zaokrągleniu do pełnych kcal (jak na ekranie, od połowy
 * w górę) wynosi 0: od −0,5 włącznie do +0,5 wyłącznie. Inaczej 1999,5 kcal dałoby
 * „2000 kcal zaplanowane” i „zostało 1 kcal”.
 */
export const KCAL_GOAL_TOLERANCE = 0.5;

export interface KcalGoalProgress {
  /** Kcal minus cel (ujemne: zostało do celu). */
  readonly difference: number;
  readonly status: KcalGoalStatus;
  /** Kcal / cel (1 = 100%). */
  readonly ratio: number;
}

/** Porównanie kcal dnia z celem profilu. Bez zaokrągleń (formatuje `@sano/core/format`). */
export function compareWithKcalGoal(kcal: number, goal: number): KcalGoalProgress {
  invariant(Number.isFinite(goal) && goal > 0, `Niepoprawny cel kcal: ${goal}`);
  const difference = kcal - goal;
  const status: KcalGoalStatus =
    difference >= -KCAL_GOAL_TOLERANCE && difference < KCAL_GOAL_TOLERANCE
      ? "MET"
      : difference > 0
        ? "OVER"
        : "UNDER";
  return { difference, status, ratio: kcal / goal };
}
