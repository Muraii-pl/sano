import { MAX_SERVINGS, type DayPlanDto, type ProfileDto } from "@sano/core";
import { DaySummary } from "./day-summary";
import { MealCard } from "./meal-card";
import { planContextOf } from "./plan-context";

/**
 * Plan wybranego dnia: podsumowanie kcal i posiłki w kolejności. Bez numerów na marginesie
 * (decyzja użytkownika 2026-12-02): posiłek rozpoznaje się po nazwie i porze.
 */
export function DayPlanView({ profile, day }: { profile: ProfileDto; day: DayPlanDto }) {
  const plan = planContextOf(profile.id, day);
  return (
    <div className="flex flex-col gap-6">
      <DaySummary planned={day.planned} goal={day.dailyKcalGoal} vsGoal={day.plannedVsGoal} />
      <ul aria-label="Posiłki" className="divide-line flex flex-col divide-y">
        {day.meals.map((meal) => (
          <li key={meal.position} className="py-5 first:pt-0 last:pb-0">
            <MealCard plan={plan} meal={meal} maxServings={MAX_SERVINGS} />
          </li>
        ))}
      </ul>
    </div>
  );
}
