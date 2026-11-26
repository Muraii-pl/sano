import { getCore, type RecipeSummaryDto } from "@sano/core";
import { formatKcal } from "@sano/core/format";
import { connection } from "next/server";

/** Lista przepisów z bazy, pogrupowana według grup. Czytana przy każdym żądaniu. */
export async function RecipeList() {
  // Dane z bazy tylko w czasie żądania: `next build` nie łączy się z bazą.
  await connection();
  const recipes = await getCore().listRecipes.execute();

  if (recipes.length === 0) {
    return <p className="text-stone-500">Brak przepisów.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {groupByName(recipes).map(([groupName, items]) => (
        <section key={groupName}>
          <h2 className="mb-3 text-sm font-medium tracking-wide text-stone-500 uppercase">
            {groupName}
          </h2>
          <ul className="flex flex-col gap-3">
            {items.map((recipe) => (
              <li key={recipe.id}>
                <RecipeCard recipe={recipe} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function RecipeCard({ recipe }: { recipe: RecipeSummaryDto }) {
  return (
    <article className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <h3 className="font-medium">{recipe.name}</h3>
      <p className="mt-1 text-sm text-stone-500">
        {recipe.totalTimeMinutes} min · {formatKcal(recipe.nutritionPerServing.kcal)} / porcja
      </p>
    </article>
  );
}

export function RecipeListSkeleton() {
  return (
    <ul className="flex flex-col gap-3" aria-busy="true" aria-label="Wczytywanie przepisów">
      {[0, 1, 2].map((i) => (
        <li key={i} className="h-20 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
      ))}
    </ul>
  );
}

function groupByName(recipes: RecipeSummaryDto[]): [string, RecipeSummaryDto[]][] {
  const groups = new Map<string, RecipeSummaryDto[]>();
  for (const recipe of recipes) {
    groups.set(recipe.groupName, [...(groups.get(recipe.groupName) ?? []), recipe]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, "pl"));
}
