import { MAX_SERVINGS, type DayPlanDto, type ProfileDto } from "@sano/core";
import { MarginList } from "@sano/ui";
import { DaySummary } from "./day-summary";
import { MealCard } from "./meal-card";
import { planContextOf } from "./plan-context";

/** Plan wybranego dnia: podsumowanie kcal i posiłki w kolejności (numery na marginesie). */
export function DayPlanView({ profile, day }: { profile: ProfileDto; day: DayPlanDto }) {
  const plan = planContextOf(profile.id, day);
  return (
    <div className="flex flex-col gap-6">
      <DaySummary planned={day.planned} goal={day.dailyKcalGoal} vsGoal={day.plannedVsGoal} />
      <MarginList
        aria-label="Posiłki"
        className="-ml-4"
        items={day.meals.map((meal) => (
          <MealCard key={meal.position} plan={plan} meal={meal} maxServings={MAX_SERVINGS} />
        ))}
      />
    </div>
  );
}
