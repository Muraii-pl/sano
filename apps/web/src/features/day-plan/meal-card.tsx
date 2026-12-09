import type { MealDto } from "@sano/core";
import { formatKcal, formatMealTime, recipeImageSources } from "@sano/core/format";
import { CheckIcon, RecipePhoto, SkipIcon, SwapIcon, buttonStyles } from "@sano/ui";
import Link from "next/link";
import { MacroFacts } from "@/features/nutrition/nutrition-facts";
import { MealStateButtons } from "./meal-state-buttons";
import type { PlanContext } from "./plan-context";

interface MealCardProps {
  plan: PlanContext;
  meal: MealDto;
  /** Czy posiłki tego dnia można oznaczyć jako zjedzone (dziś i wstecz). */
  canMarkEaten: boolean;
  /** Id podpowiedzi przy zablokowanym Zjedzony (jedna na dzień). */
  eatenHintId: string;
}

/**
 * Posiłek w planie dnia (wiersz listy, bez pudełka: docs/conventions.md, UI):
 * - nagłówek: nazwa z plakietką stanu i pora;
 * - przepis i jego kcal w jednej linii, pod spodem kompaktowe makro (zawsze 1 porcja, decyzja
 *   2026-12-02; porcje zmienia się tylko na ekranie przepisu); pominięty przekreślony;
 * - pusty posiłek: pole „Wybierz przepis” z nazwą grupy (bez losowania, ADR 005);
 * - akcje w jednej linii: Zmień / Pomiń / Zjedzony.
 * Zjedzony i pominięty są zwinięte: makro pod „Makroskładniki” (natywne `<details>`, bez stanu
 * w kliencie). Wybór przepisu: `/posilek/N`.
 */
export function MealCard({ plan, meal, canMarkEaten, eatenHintId }: MealCardProps) {
  const headingId = `meal-${meal.position}`;
  const chooseHref = `/posilek/${meal.position}`;
  const skipped = meal.state === "SKIPPED";
  const collapsed = meal.state !== "PLANNED";
  const recipe = meal.recipe;

  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 id={headingId} className="text-lg leading-7 font-bold">
            {meal.name}
          </h2>
          <StateBadge state={meal.state} />
        </div>
        <p className="text-muted shrink-0 pt-1 text-sm tabular-nums">{formatMealTime(meal.time)}</p>
      </header>

      {recipe ? (
        // Pominięty: przekreślony i w kolorze `muted` (bez przezroczystości: kontrast ≥ 4,5:1).
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            {/* Miniatura dla myszy i dotyku; czytnik i klawiatura mają link z nazwą obok. */}
            <Link href={`/przepisy/${recipe.id}?porcje=1`} tabIndex={-1} aria-hidden="true">
              <RecipePhoto
                source={recipe.imageUrl ? recipeImageSources(recipe.imageUrl, "thumb") : undefined}
                size="thumb"
                className={skipped ? "grayscale" : ""}
              />
            </Link>
            <Link
              href={`/przepisy/${recipe.id}?porcje=1`}
              className={`min-w-0 flex-1 font-bold underline-offset-4 hover:underline ${
                skipped ? "text-muted line-through" : "text-ink"
              }`}
            >
              {recipe.name}
            </Link>
            {meal.nutrition ? (
              <span
                className={`font-display shrink-0 text-lg font-bold whitespace-nowrap ${
                  skipped ? "text-muted" : ""
                }`}
              >
                {formatKcal(meal.nutrition.kcal)}
              </span>
            ) : null}
          </div>
          {!recipe.listed ? (
            <p className="text-muted text-sm">
              Ten przepis wycofano z aplikacji: zostaje w tym dniu, ale nie da się go wybrać
              ponownie.
            </p>
          ) : null}
          {meal.nutrition && !collapsed ? <MacroFacts nutrition={meal.nutrition} /> : null}
        </div>
      ) : (
        <p className="border-line text-muted rounded-control border border-dashed px-3 py-3 text-sm">
          {skipped
            ? "Pominięty, bez przepisu."
            : meal.groupName
              ? `Brak przepisu. Wybierz z grupy „${meal.groupName}”.`
              : "Brak przepisu."}
        </p>
      )}

      {meal.nutrition && collapsed ? (
        <details className="group">
          <summary className="text-ink flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold select-none">
            <span aria-hidden="true" className="transition-transform group-open:rotate-90">
              ›
            </span>
            Makroskładniki
          </summary>
          <MacroFacts nutrition={meal.nutrition} />
        </details>
      ) : null}

      <MealStateButtons
        plan={plan}
        position={meal.position}
        mealName={meal.name}
        state={meal.state}
        hasRecipe={recipe !== undefined}
        canMarkEaten={canMarkEaten}
        eatenHintId={eatenHintId}
        leading={
          recipe ? (
            <Link
              href={chooseHref}
              aria-label={`${meal.name}: zmień przepis`}
              className={buttonStyles({ variant: "secondary", size: "fill" })}
            >
              <SwapIcon />
              Zmień
            </Link>
          ) : (
            <Link
              href={chooseHref}
              aria-label={`${meal.name}: wybierz przepis`}
              className={buttonStyles({ size: "fill" })}
            >
              Wybierz przepis
            </Link>
          )
        }
      />
    </article>
  );
}

/** Plakietka stanu przy nazwie posiłku; zaplanowany nie ma plakietki. */
function StateBadge({ state }: { state: MealDto["state"] }) {
  if (state === "PLANNED") return null;
  const eaten = state === "EATEN";
  return (
    <span
      className={`rounded-control inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold ${
        eaten ? "bg-ink-soft text-ink" : "border-line text-muted border"
      }`}
    >
      {eaten ? <CheckIcon /> : <SkipIcon />}
      {eaten ? "Zjedzony" : "Pominięty"}
    </span>
  );
}
