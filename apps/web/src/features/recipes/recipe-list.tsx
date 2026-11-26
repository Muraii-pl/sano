import { getCore, type RecipeSummaryDto } from "@sano/core";
import { formatKcal } from "@sano/core/format";
import { connection } from "next/server";

/** Lista przepisów z bazy, pogrupowana według grup. Czytana przy każdym żądaniu. */
export async function RecipeList() {
  // Dane z bazy tylko w czasie żądania: `next build` nie łączy się z bazą.
  await connection();
  const recipes = await getCore().listRecipes.execute();

  if (recipes.length === 0) {
    return <p className="text-muted">Nie ma jeszcze przepisów. Dodaj pierwszy w panelu admina.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {groupByName(recipes).map(([groupName, items]) => (
        <section key={groupName} aria-labelledby={`group-${groupName}`}>
          <h2 id={`group-${groupName}`} className="mb-1 text-xl font-bold">
            {groupName}
          </h2>
          {/* Wiersze oddzielone liniami jak w zeszycie, bez kart. */}
          <ul className="divide-line border-line divide-y border-y">
            {items.map((recipe) => (
              <li key={recipe.id}>
                <RecipeRow recipe={recipe} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function RecipeRow({ recipe }: { recipe: RecipeSummaryDto }) {
  return (
    <article className="flex items-baseline justify-between gap-4 py-3">
      <h3 className="font-body text-base leading-snug font-bold">{recipe.name}</h3>
      <p className="text-muted shrink-0 text-right text-sm">
        {formatKcal(recipe.nutritionPerServing.kcal)}
        <br />
        {recipe.totalTimeMinutes} min
      </p>
    </article>
  );
}

export function RecipeListSkeleton() {
  return (
    <ul
      className="divide-line border-line divide-y border-y"
      aria-busy="true"
      aria-label="Wczytywanie przepisów"
    >
      {[0, 1, 2].map((i) => (
        <li key={i} className="py-3">
          <div className="bg-ink-soft rounded-control h-10 animate-pulse" />
        </li>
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
