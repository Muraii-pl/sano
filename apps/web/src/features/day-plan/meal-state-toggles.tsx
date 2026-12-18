"use client";

import type { MealState } from "@sano/core";
import { CheckIcon, SkipIcon, buttonStyles } from "@sano/ui";
import type { ReactNode } from "react";

export interface MealStateTogglesProps {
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
  /** W trakcie zapisu oba przełączniki są wyłączone. */
  pending: boolean;
  error?: string;
}

/**
 * Przełączniki Zjedzony / Pomiń (`aria-pressed`) bez zapisu: przyciski `submit` z polem `state`
 * (stan docelowy). Zapis robi formularz wokół: online Server Action (`MealStateButtons`), offline
 * kolejka zmian (ADR 011). Klik na nieaktywnym ustawia stan, klik na aktywnym cofa do
 * zaplanowanego; można przejść wprost Zjedzony ↔ Pominięty (P1).
 */
export function MealStateToggles({
  mealName,
  state,
  hasRecipe,
  canMarkEaten,
  eatenHintId,
  leading,
  pending,
  error,
}: MealStateTogglesProps) {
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
    <>
      {/* Jedna linia: Zmień, Pomiń, Zjedzony, rozciągnięte po równo (`size: "fill"`). */}
      <div className="flex gap-2">
        {leading}
        {toggle("SKIPPED", "Pomiń")}
        {hasRecipe ? toggle("EATEN", "Zjedzony", !canMarkEaten) : null}
      </div>
      {error ? (
        <p role="alert" className="text-margin text-sm font-bold">
          {error}
        </p>
      ) : null}
    </>
  );
}
