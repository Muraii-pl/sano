"use client";

import { formatServings } from "@sano/core/format";
import { IDLE, buttonStyles } from "@sano/ui";
import { useActionState } from "react";
import { changeServingsAction } from "./actions";
import { PlanContextFields, type PlanContext } from "./plan-context";

interface MealServingsProps {
  plan: PlanContext;
  position: number;
  /** Nazwa posiłku do etykiet przycisków („Śniadanie: mniej porcji”). */
  mealName: string;
  servings: number;
  maxServings: number;
}

/**
 * Porcje posiłku „− N +”. Każdy przycisk wysyła docelową liczbę porcji (nie „+1”), więc szybki
 * dwuklik nie zmieni jej podwójnie. Przeliczenie kcal robi serwer (domena) po odświeżeniu.
 */
export function MealServings({
  plan,
  position,
  mealName,
  servings,
  maxServings,
}: MealServingsProps) {
  const [state, formAction, pending] = useActionState(
    changeServingsAction.bind(null, position),
    IDLE,
  );
  const step = (target: number, label: string, sign: string) => (
    <button
      type="submit"
      name="servings"
      value={target}
      disabled={pending || target < 1 || target > maxServings}
      aria-label={`${mealName}: ${label}`}
      className={buttonStyles({ variant: "secondary", size: "icon" })}
    >
      <span aria-hidden="true">{sign}</span>
    </button>
  );
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <PlanContextFields plan={plan} />
      <div className="flex items-center gap-2">
        {step(servings - 1, "mniej porcji", "−")}
        {/* <output> ma rolę `status`: czytnik ogłasza nową liczbę porcji po odświeżeniu. */}
        <output className="font-display min-w-8 text-center text-xl font-bold">
          <span aria-hidden="true">{servings}</span>
          <span className="sr-only">{formatServings(servings)}</span>
        </output>
        {step(servings + 1, "więcej porcji", "+")}
      </div>
      {state.status === "error" ? (
        <p role="alert" className="text-margin text-sm font-bold">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
