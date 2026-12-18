import type { DayPlanDto, MealDto } from "@sano/core";
import { CartIcon, buttonStyles } from "@sano/ui";
import type { ReactNode } from "react";
import { AppLink } from "@/features/navigation/app-link";
import { DaySummary } from "./day-summary";
import { MealCard } from "./meal-card";

/** Id wspólnej podpowiedzi dla zablokowanych przycisków Zjedzony (bez spacji: `aria-describedby`). */
const EATEN_HINT_ID = "eaten-hint";

/** Co linia akcji posiłku dostaje od widoku dnia. */
export interface MealActionsContext {
  /** Czy posiłki tego dnia można oznaczyć jako zjedzone (dziś i wstecz). */
  canMarkEaten: boolean;
  /** Id podpowiedzi przy zablokowanym Zjedzony (jedna na dzień). */
  eatenHintId: string;
}

/**
 * Plan wybranego dnia: podsumowanie kcal i posiłki w kolejności. Bez numerów na marginesie
 * (decyzja użytkownika 2026-12-02): posiłek rozpoznaje się po nazwie i porze.
 * Widok wspólny dla online i offline (ADR 011): akcje posiłków podaje opakowanie (`mealActions`).
 */
export function DayPlanView({
  day,
  mealActions,
}: {
  day: DayPlanDto;
  mealActions: (meal: MealDto, context: MealActionsContext) => ReactNode;
}) {
  const context = { canMarkEaten: day.canMarkEaten, eatenHintId: EATEN_HINT_ID };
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
            <MealCard meal={meal} actions={mealActions(meal, context)} />
          </li>
        ))}
      </ul>
      <AppLink href="/zakupy" className={buttonStyles({ variant: "secondary" })}>
        <CartIcon />
        Lista zakupów
      </AppLink>
    </div>
  );
}
