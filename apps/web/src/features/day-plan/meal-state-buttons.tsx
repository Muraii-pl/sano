"use client";

import { IDLE } from "@sano/ui";
import { submitWithoutReset } from "@sano/ui/form-hooks";
import { useActionState } from "react";
import { changeMealStateAction } from "./actions";
import { MealStateToggles, type MealStateTogglesProps } from "./meal-state-toggles";
import { PlanContextFields, type PlanContext } from "./plan-context";

type MealStateButtonsProps = Omit<MealStateTogglesProps, "pending" | "error"> & {
  plan: PlanContext;
  position: number;
};

/**
 * Zjedzony / Pomiń online: formularz z Server Action. Każdy przycisk wysyła stan docelowy
 * (dwuklik niczego nie psuje) i stan z ekranu (`from`).
 */
export function MealStateButtons({ plan, position, ...toggles }: MealStateButtonsProps) {
  const [formState, formAction, pending] = useActionState(
    changeMealStateAction.bind(null, position),
    IDLE,
  );
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-1"
    >
      <PlanContextFields plan={plan} />
      {/* Stan z ekranu: core odrzuci zmianę, jeśli w innej karcie stan jest już inny. */}
      <input type="hidden" name="from" value={toggles.state} />
      <MealStateToggles
        {...toggles}
        pending={pending}
        error={formState.status === "error" ? formState.error : undefined}
      />
    </form>
  );
}
