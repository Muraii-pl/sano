"use client";

import type { MealState } from "@sano/core";
import { CheckIcon, IDLE, SkipIcon, buttonStyles } from "@sano/ui";
import { submitWithoutReset } from "@sano/ui/form-hooks";
import { useActionState, type ReactNode } from "react";
import { changeMealStateAction } from "./actions";
import { PlanContextFields, type PlanContext } from "./plan-context";

interface MealStateButtonsProps {
  plan: PlanContext;
  position: number;
  /** Nazwa posiłku do nazw przycisków dla czytnika („Śniadanie: zjedzony”). */
  mealName: string;
  state: MealState;
  /** Bez przepisu nie ma czego zjeść: tylko Pomiń (P2). */
  hasRecipe: boolean;
  /** Zjedzony tylko dziś i wstecz (z core, UI nie liczy dat). */
  canMarkEaten: boolean;
  /** Id wspólnej podpowiedzi „dlaczego Zjedzony nie działa” (jedna na dzień, w `DayPlanView`). */
  eatenHintId: string;
  /** Akcja przepisu przed przełącznikami, w tej samej linii (Zmień / Wybierz przepis). */
  leading?: ReactNode;
}

/**
 * Przełączniki Zjedzony / Pomiń (`aria-pressed`). Klik na nieaktywnym ustawia stan, klik na
 * aktywnym cofa do zaplanowanego; można przejść wprost Zjedzony ↔ Pominięty (P1). Każdy przycisk
 * wysyła stan docelowy (dwuklik niczego nie psuje) i stan z ekranu (`from`). W trakcie zapisu
 * oba są wyłączone.
 */
export function MealStateButtons({
  plan,
  position,
  mealName,
  state,
  hasRecipe,
  canMarkEaten,
  eatenHintId,
  leading,
}: MealStateButtonsProps) {
  const [formState, formAction, pending] = useActionState(
    changeMealStateAction.bind(null, position),
    IDLE,
  );
  // Zablokowany Zjedzony (przyszły dzień): `aria-disabled` zamiast `disabled`, żeby przycisk
  // dostawał fokus i czytnik przeczytał podpowiedź; kliknięcie i Enter blokuje `onClick`.
  // Domena i tak odrzuciłaby zapis.
  const toggle = (target: Exclude<MealState, "PLANNED">, label: string, blocked = false) => {
    const pressed = state === target;
    return (
      <button
        type="submit"
        name="state"
        value={pressed ? "PLANNED" : target}
        aria-pressed={pressed}
        aria-label={`${mealName}: ${label.toLowerCase()}`}
        aria-describedby={blocked ? eatenHintId : undefined}
        aria-disabled={blocked || undefined}
        onClick={blocked ? (event) => event.preventDefault() : undefined}
        disabled={pending}
        className={buttonStyles({ variant: pressed ? "primary" : "secondary", size: "fill" })}
      >
        {target === "EATEN" ? <CheckIcon /> : <SkipIcon />}
        {label}
      </button>
    );
  };
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-1"
    >
      <PlanContextFields plan={plan} />
      {/* Stan z ekranu: core odrzuci zmianę, jeśli w innej karcie stan jest już inny. */}
      <input type="hidden" name="from" value={state} />
      {/* Jedna linia: Zmień, Pomiń, Zjedzony, rozciągnięte po równo (`size: "fill"`). */}
      <div className="flex gap-2">
        {leading}
        {toggle("SKIPPED", "Pomiń")}
        {hasRecipe ? toggle("EATEN", "Zjedzony", !canMarkEaten) : null}
      </div>
      {formState.status === "error" ? (
        <p role="alert" className="text-margin text-sm font-bold">
          {formState.error}
        </p>
      ) : null}
    </form>
  );
}
