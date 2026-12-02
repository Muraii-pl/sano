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
  /** Akcja przepisu przed przełącznikami, w tej samej linii (Zmień / Wybierz przepis). */
  leading?: ReactNode;
}

/**
 * Przełączniki Zjedzony / Pomiń (`aria-pressed`). Klik na nieaktywnym ustawia stan, klik na
 * aktywnym cofa do zaplanowanego; można przejść wprost Zjedzony ↔ Pominięty (P1). Każdy przycisk
 * wysyła stan docelowy, więc dwuklik niczego nie psuje. W trakcie zapisu oba są wyłączone.
 */
export function MealStateButtons({
  plan,
  position,
  mealName,
  state,
  hasRecipe,
  canMarkEaten,
  leading,
}: MealStateButtonsProps) {
  const [formState, formAction, pending] = useActionState(
    changeMealStateAction.bind(null, position),
    IDLE,
  );
  const hintId = `meal-${position}-eaten-hint`;
  const toggle = (target: Exclude<MealState, "PLANNED">, label: string, disabled = false) => {
    const pressed = state === target;
    return (
      <button
        type="submit"
        name="state"
        value={pressed ? "PLANNED" : target}
        aria-pressed={pressed}
        aria-label={`${mealName}: ${label.toLowerCase()}`}
        aria-describedby={target === "EATEN" && !canMarkEaten ? hintId : undefined}
        disabled={pending || disabled}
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
      {/* Jedna linia: Zmień, Pomiń, Zjedzony, rozciągnięte po równo (`size: "fill"`). */}
      <div className="flex gap-2">
        {leading}
        {toggle("SKIPPED", "Pomiń")}
        {hasRecipe ? toggle("EATEN", "Zjedzony", !canMarkEaten) : null}
      </div>
      {hasRecipe && !canMarkEaten ? (
        <p id={hintId} className="text-muted text-sm">
          Zjedzony możesz oznaczyć w dniu posiłku albo później.
        </p>
      ) : null}
      {formState.status === "error" ? (
        <p role="alert" className="text-margin text-sm font-bold">
          {formState.error}
        </p>
      ) : null}
    </form>
  );
}
