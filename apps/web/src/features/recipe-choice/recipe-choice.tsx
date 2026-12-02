import type { MealDto, RecipeGroupDto, RecipeSummaryDto } from "@sano/core";
import { formatMealTime, formatMinutes } from "@sano/core/format";
import { buttonStyles } from "@sano/ui";
import Form from "next/form";
import Link from "next/link";
import { NutritionFacts } from "@/features/nutrition/nutrition-facts";
import type { PlanContext } from "@/features/day-plan/plan-context";
import { ChooseRecipeButton } from "./choose-recipe-button";

interface RecipeChoiceProps {
  plan: PlanContext;
  meal: MealDto;
  groups: readonly RecipeGroupDto[];
  /** Grupa, której przepisy są na liście (z adresu albo grupa posiłku). */
  groupId: string;
  query: string;
  recipes: readonly RecipeSummaryDto[];
}

/**
 * Wybór przepisu dla posiłku: grupy (start od grupy posiłku), wyszukiwarka po nazwie i lista
 * opublikowanych przepisów z makro na porcję. Jedyne wejście do grup przepisów w web (ADR 005).
 * Filtry w adresie (`?grupa=&szukaj=`), więc działają bez JS i przyciskiem „wstecz”.
 */
export function RecipeChoice({ plan, meal, groups, groupId, query, recipes }: RecipeChoiceProps) {
  const base = `/posilek/${meal.position}`;
  const groupHref = (id: string) =>
    `${base}?grupa=${id}${query ? `&szukaj=${encodeURIComponent(query)}` : ""}`;
  const groupName = groups.find((g) => g.id === groupId)?.name;
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Grupy przepisów" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2 pb-1">
          {groups.map((group) => (
            <li key={group.id} className="shrink-0">
              <Link
                href={groupHref(group.id)}
                replace
                scroll={false}
                aria-current={group.id === groupId ? "page" : undefined}
                className="border-line text-ink aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper rounded-control inline-flex min-h-11 items-center border px-3 text-sm font-bold whitespace-nowrap"
              >
                {group.name}
                {group.id === meal.groupId ? (
                  <span className="sr-only"> (grupa posiłku)</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Form action={base} role="search" className="flex items-end gap-2">
        <input type="hidden" name="grupa" value={groupId} />
        <label className="flex flex-1 flex-col gap-1 text-sm font-bold">
          Szukaj w grupie
          <input
            type="search"
            name="szukaj"
            defaultValue={query}
            // Klucz z wartością: po zmianie grupy pole pokazuje stan z adresu.
            key={`${groupId}-${query}`}
            maxLength={100}
            autoComplete="off"
            className="border-line bg-sheet rounded-control min-h-11 w-full border px-3 font-normal"
          />
        </label>
        <button type="submit" className={buttonStyles({ variant: "secondary" })}>
          Szukaj
        </button>
      </Form>

      <section aria-labelledby="recipe-choice-list" className="flex flex-col gap-3">
        <h2 id="recipe-choice-list" className="text-muted text-sm">
          {query ? `Wyniki dla „${query}” w grupie „${groupName}”` : `Grupa „${groupName}”`}:{" "}
          {recipes.length}
        </h2>
        {recipes.length > 0 ? (
          <ul className="flex flex-col gap-4">
            {recipes.map((recipe) => {
              const current = recipe.id === meal.recipe?.id;
              return (
                <li
                  key={recipe.id}
                  className="border-line bg-sheet rounded-control flex flex-col gap-3 border p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="leading-6 font-bold">{recipe.name}</h3>
                      <p className="text-muted text-sm">{formatMinutes(recipe.totalTimeMinutes)}</p>
                    </div>
                    {current ? (
                      <span className="text-ink shrink-0 text-sm font-bold">W posiłku</span>
                    ) : (
                      <ChooseRecipeButton
                        plan={plan}
                        position={meal.position}
                        recipeId={recipe.id}
                        recipeName={recipe.name}
                      />
                    )}
                  </div>
                  <div>
                    <p className="text-muted mb-1 text-sm">Na porcję:</p>
                    <NutritionFacts nutrition={recipe.nutritionPerServing} />
                  </div>
                  <Link
                    href={`/przepisy/${recipe.id}`}
                    className="text-ink self-start text-sm font-bold underline underline-offset-4"
                  >
                    Zobacz przepis
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p>
            {query
              ? "Nic nie pasuje. Zmień frazę albo wybierz inną grupę."
              : "W tej grupie nie ma jeszcze przepisów. Wybierz inną grupę."}
          </p>
        )}
      </section>
    </div>
  );
}

/** Opis posiłku w nagłówku: „Śniadanie · 7:00–9:00”. */
export function mealLabel(meal: MealDto): string {
  return `${meal.name} · ${formatMealTime(meal.time)}`;
}
