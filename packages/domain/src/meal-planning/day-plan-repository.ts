import type { DayPlan } from "./day-plan";

/** Port: plany dnia. Implementacja w `packages/core` (TODO: w zadaniu z planowaniem dnia). */
export interface DayPlanRepository {
  findByDate(date: string): Promise<DayPlan | null>;
  save(plan: DayPlan): Promise<void>;
}
