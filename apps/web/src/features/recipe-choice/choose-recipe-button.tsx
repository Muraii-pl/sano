"use client";

import { IDLE, buttonStyles } from "@sano/ui";
import { useActionState } from "react";
import { chooseRecipeAction } from "@/features/day-plan/actions";
import { PlanContextFields, type PlanContext } from "@/features/day-plan/plan-context";

interface ChooseRecipeButtonProps {
  plan: PlanContext;
  position: number;
  recipeId: string;
  recipeName: string;
}

/** „Wybierz”: zapisuje przepis w posiłku i wraca do planu. Błąd (np. przepis wycofany) przy przycisku. */
export function ChooseRecipeButton({
  plan,
  position,
  recipeId,
  recipeName,
}: ChooseRecipeButtonProps) {
  const [state, formAction, pending] = useActionState(
    chooseRecipeAction.bind(null, position),
    IDLE,
  );
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <PlanContextFields plan={plan} />
      <input type="hidden" name="recipeId" value={recipeId} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`Wybierz: ${recipeName}`}
        className={buttonStyles()}
      >
        {pending ? "Zapisywanie…" : "Wybierz"}
      </button>
      {state.status === "error" ? (
        <p role="alert" className="text-margin text-sm font-bold">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
