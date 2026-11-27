import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { formatIngredientAmount, formatKcal, formatServings } from "@sano/core/format";
import Link from "next/link";
import { loadRecipe } from "./load-recipe";

interface RecipeDetailsProps {
  id: string;
  /** Surowa wartość `?porcje=` z adresu, walidowana przy ładowaniu przepisu. */
  servingsParam: string | string[] | undefined;
}

// TODO(krok 4): właściwe komponenty (nagłówek z makro, licznik porcji, składniki, kroki).
export async function RecipeDetails({ id, servingsParam }: RecipeDetailsProps) {
  const recipe = await loadRecipe(id, servingsParam);
  return (
    <>
      <NotebookHeader title={recipe.name} description={recipe.groupName} before={<BackLink />} />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <p className="mb-4">
          {formatServings(recipe.servings)}, {formatKcal(recipe.nutritionPerServing.kcal)} na porcję
        </p>
        <ul className="divide-line border-line divide-y border-y">
          {recipe.ingredients.map((line) => (
            <li key={line.ingredientId} className="flex justify-between gap-4 py-2">
              <span>{line.productName}</span>
              <span className="text-muted shrink-0">
                {formatIngredientAmount(line.grams, line.measure)}
              </span>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/"
      className="text-ink self-start text-sm font-bold underline-offset-4 hover:underline"
    >
      ← Przepisy
    </Link>
  );
}

export function RecipeDetailsSkeleton() {
  return (
    <>
      <NotebookHeader title={<span className="sr-only">Wczytywanie przepisu…</span>} />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto w-full max-w-md flex-1 px-4 py-6"
        aria-busy="true"
      >
        <div className="bg-ink-soft rounded-control h-40 animate-pulse" />
      </main>
    </>
  );
}
