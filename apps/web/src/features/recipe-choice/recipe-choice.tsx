import type { MealDto, RecipeSummaryDto } from "@sano/core";
import { formatMealTime, formatMinutes, recipeImageSources } from "@sano/core/format";
import { RecipePhoto, buttonStyles } from "@sano/ui";
import Form from "next/form";
import Link from "next/link";
import { NutritionFacts } from "@/features/nutrition/nutrition-facts";
import type { PlanContext } from "@/features/day-plan/plan-context";
import { ChooseRecipeButton } from "./choose-recipe-button";

interface RecipeChoiceProps {
  plan: PlanContext;
  /** Posiłek z grupą (`groupId`): lista ma tylko przepisy tej grupy. */
  meal: MealDto;
  query: string;
  recipes: readonly RecipeSummaryDto[];
}

/**
 * Wybór przepisu dla posiłku: tylko opublikowane przepisy z grupy posiłku (bez przełączania grup,
 * decyzja 2026-12-02), wyszukiwarka po nazwie i makro na porcję. Fraza w adresie (`?szukaj=`),
 * więc działa bez JS i przyciskiem „wstecz”.
 */
export function RecipeChoice({ plan, meal, query, recipes }: RecipeChoiceProps) {
  const base = `/posilek/${meal.position}`;
  const groupName = meal.groupName;
  return (
    <div className="flex flex-col gap-5">
      <Form action={base} role="search" className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-sm font-bold">
          Szukaj w grupie
          <input
            type="search"
            name="szukaj"
            defaultValue={query}
            // Klucz z frazą: po nawigacji pole pokazuje stan z adresu.
            key={query}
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
                  <div className="flex items-start gap-3">
                    {/* Miniatura dla myszy i dotyku; czytnik i klawiatura mają „Zobacz przepis”. */}
                    <Link href={`/przepisy/${recipe.id}`} tabIndex={-1} aria-hidden="true">
                      <RecipePhoto
                        source={
                          recipe.imageUrl ? recipeImageSources(recipe.imageUrl, "thumb") : undefined
                        }
                        size="thumb"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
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
          <p>{query ? "Nic nie pasuje. Zmień frazę." : "W tej grupie nie ma jeszcze przepisów."}</p>
        )}
      </section>
    </div>
  );
}

/** Opis posiłku w nagłówku: „Śniadanie · 7:00–9:00”. */
export function mealLabel(meal: MealDto): string {
  return `${meal.name} · ${formatMealTime(meal.time)}`;
}
