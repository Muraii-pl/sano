import type { ProfileId } from "../shared/ids";
import type { DayPlan } from "./day-plan";

/** Port: plany dnia profili. Implementacja w `packages/core` (infrastruktura). */
export interface DayPlanRepository {
  findByProfileAndDate(profileId: ProfileId, date: string): Promise<DayPlan | null>;
  /** Zapisane plany profilu w zakresie dat (włącznie), np. tydzień do paska dni. */
  findInRange(profileId: ProfileId, from: string, to: string): Promise<DayPlan[]>;
  /**
   * Zapis planu. Niezapisany (`plan.isSaved` false): utworzenie; jeśli dzień profilu już istnieje
   * (np. druga karta), konflikt. Zapisany: tylko jeśli w bazie nadal jest `plan.version`.
   */
  save(plan: DayPlan): Promise<void>;
}
