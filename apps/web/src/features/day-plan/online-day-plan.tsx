import type { DayPlanDto, MealDto, ProfileDto } from "@sano/core";
import { SwapIcon, buttonStyles } from "@sano/ui";
import Link from "next/link";
import { DayPlanView } from "./day-plan-view";
import { MealStateButtons } from "./meal-state-buttons";
import { planContextOf } from "./plan-context";

/**
 * Plan dnia online: wspólny `DayPlanView` z akcjami serwera. Zmień / Wybierz przepis prowadzi
 * do `/posilek/N`, Zjedzony / Pomiń zapisuje Server Action.
 */
export function OnlineDayPlan({ profile, day }: { profile: ProfileDto; day: DayPlanDto }) {
  const plan = planContextOf(profile.id, day);
  return (
    <DayPlanView
      day={day}
      mealActions={(meal, { canMarkEaten, eatenHintId }) => (
        <MealStateButtons
          plan={plan}
          position={meal.position}
          mealName={meal.name}
          state={meal.state}
          hasRecipe={meal.recipe !== undefined}
          canMarkEaten={canMarkEaten}
          eatenHintId={eatenHintId}
          leading={<ChooseRecipeLink meal={meal} />}
        />
      )}
    />
  );
}

function ChooseRecipeLink({ meal }: { meal: MealDto }) {
  const href = `/posilek/${meal.position}`;
  return meal.recipe ? (
    <Link
      href={href}
      aria-label={`${meal.name}: zmień przepis`}
      className={buttonStyles({ variant: "secondary", size: "fill" })}
    >
      <SwapIcon />
      Zmień
    </Link>
  ) : (
    <Link
      href={href}
      aria-label={`${meal.name}: wybierz przepis`}
      className={buttonStyles({ size: "fill" })}
    >
      Wybierz przepis
    </Link>
  );
}
