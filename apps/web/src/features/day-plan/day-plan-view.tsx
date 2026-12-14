import type { DayPlanDto, ProfileDto } from "@sano/core";
import { CartIcon, buttonStyles } from "@sano/ui";
import Link from "next/link";
import { DaySummary } from "./day-summary";
import { MealCard } from "./meal-card";
import { planContextOf } from "./plan-context";

/**
 * Plan wybranego dnia: podsumowanie kcal i posiłki w kolejności. Bez numerów na marginesie
 * (decyzja użytkownika 2026-12-02): posiłek rozpoznaje się po nazwie i porze.
 */
/** Id wspólnej podpowiedzi dla zablokowanych przycisków Zjedzony (bez spacji: `aria-describedby`). */
const EATEN_HINT_ID = "eaten-hint";

export function DayPlanView({ profile, day }: { profile: ProfileDto; day: DayPlanDto }) {
  const plan = planContextOf(profile.id, day);
  // Jedna podpowiedź na dzień zamiast przy każdym posiłku (czytnik i ekran dostają ją raz).
  const showEatenHint = !day.canMarkEaten && day.meals.some((m) => m.recipe);
  return (
    <div className="flex flex-col gap-6">
      <DaySummary
        eaten={day.eaten}
        planned={day.planned}
        dailyKcalGoal={day.dailyKcalGoal}
        eatenVsGoal={day.eatenVsGoal}
        plannedVsGoal={day.plannedVsGoal}
      />
      {showEatenHint ? (
        <p id={EATEN_HINT_ID} className="text-muted text-sm">
          To przyszły dzień: posiłki oznaczysz jako zjedzone w dniu posiłku albo później.
        </p>
      ) : null}
      <ul aria-label="Posiłki" className="divide-line flex flex-col divide-y">
        {day.meals.map((meal) => (
          <li key={meal.position} className="py-5 first:pt-0 last:pb-0">
            <MealCard
              plan={plan}
              meal={meal}
              canMarkEaten={day.canMarkEaten}
              eatenHintId={EATEN_HINT_ID}
            />
          </li>
        ))}
      </ul>
      <Link href="/zakupy" className={buttonStyles({ variant: "secondary" })}>
        <CartIcon />
        Lista zakupów
      </Link>
    </div>
  );
}
