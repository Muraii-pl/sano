import type { MealDto } from "@sano/core";
import { formatForServings, formatMealTime } from "@sano/core/format";
import { buttonStyles } from "@sano/ui";
import Link from "next/link";
import { NutritionFacts } from "@/features/nutrition/nutrition-facts";
import { MealServings } from "./meal-servings";
import type { PlanContext } from "./plan-context";

interface MealCardProps {
  plan: PlanContext;
  meal: MealDto;
  maxServings: number;
}

/**
 * Posiłek w planie dnia: nazwa i pora, przepis z makro dla liczby porcji, porcje, zmiana przepisu.
 * Pusty posiłek: „Wybierz przepis” (bez losowania, ADR 005). Wybór przepisu: `/posilek/N`.
 */
export function MealCard({ plan, meal, maxServings }: MealCardProps) {
  const headingId = `meal-${meal.position}`;
  const chooseHref = `/posilek/${meal.position}`;
  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-3">
      <header className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-lg leading-7 font-bold">
          {meal.name}
        </h2>
        <p className="text-muted shrink-0 text-sm">{formatMealTime(meal.time)}</p>
      </header>
      {meal.recipe ? (
        <>
          <Link
            href={`/przepisy/${meal.recipe.id}?porcje=${meal.servings}`}
            className="text-ink font-bold underline-offset-4 hover:underline"
          >
            {meal.recipe.name}
          </Link>
          {meal.recipe.listed ? null : (
            <p className="text-muted text-sm">
              Ten przepis wycofano z aplikacji: zostaje w tym dniu, ale nie da się go wybrać
              ponownie.
            </p>
          )}
          {meal.nutrition ? (
            <div>
              <p className="text-muted mb-1 text-sm first-letter:uppercase">
                {formatForServings(meal.servings)}:
              </p>
              <NutritionFacts nutrition={meal.nutrition} />
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-3">
            <Link href={chooseHref} className={buttonStyles({ variant: "secondary" })}>
              Zmień przepis
            </Link>
            <MealServings
              plan={plan}
              position={meal.position}
              mealName={meal.name}
              servings={meal.servings}
              maxServings={maxServings}
            />
          </div>
        </>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <p className="text-muted text-sm">
            {meal.groupName ? `Przepisy z grupy „${meal.groupName}”.` : "Bez przepisu."}
          </p>
          <Link href={chooseHref} className={buttonStyles()}>
            Wybierz przepis
          </Link>
        </div>
      )}
    </article>
  );
}
