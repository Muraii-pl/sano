import { getCore, type RecipeSummaryDto } from "@sano/core";
import { formatKcal, formatMinutes } from "@sano/core/format";
import Link from "next/link";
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
      {groupByGroup(recipes).map(({ groupId, groupName, items }) => (
        // id z UUID grupy: nazwa ma spacje, a aria-labelledby dzieli wartość po spacjach.
        <section key={groupId} aria-labelledby={`group-${groupId}`}>
          <h2 id={`group-${groupId}`} className="mb-1 text-xl font-bold">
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
    // Cały wiersz jest linkiem: duży cel dotyku na telefonie.
    <Link
      href={`/przepisy/${recipe.id}`}
      className="hover:bg-ink-soft -mx-2 flex items-center justify-between gap-4 px-2 py-3 transition-colors"
    >
      <h3 className="font-body min-w-0 text-base leading-snug font-bold wrap-break-word">
        {recipe.name}
      </h3>
      <span className="flex shrink-0 items-center gap-3">
        <span className="text-muted text-right text-sm">
          {formatKcal(recipe.nutritionPerServing.kcal)}
          <br />
          {formatMinutes(recipe.totalTimeMinutes)}
        </span>
        <span aria-hidden="true" className="text-ink text-xl">
          ›
        </span>
      </span>
    </Link>
  );
}

export function RecipeListSkeleton() {
  return (
    <ul
      className="divide-line border-line divide-y border-y"
      aria-busy="true"
      aria-label="Wczytywanie przepisów…"
    >
      {[0, 1, 2].map((i) => (
        <li key={i} className="py-3">
          <div className="bg-ink-soft rounded-control h-10 animate-pulse" />
        </li>
      ))}
    </ul>
  );
}

interface RecipeGroupSection {
  groupId: string;
  groupName: string;
  items: RecipeSummaryDto[];
}

/**
 * Sekcja dla każdej grupy; przepis z kilkoma grupami pojawia się w każdej z nich.
 * Lista tymczasowa: docelowo web pokazuje przepisy jednej grupy przy posiłku („Zmień przepis”).
 */
function groupByGroup(recipes: RecipeSummaryDto[]): RecipeGroupSection[] {
  const sections = new Map<string, RecipeGroupSection>();
  for (const recipe of recipes) {
    for (const group of recipe.groups) {
      const section = sections.get(group.id) ?? {
        groupId: group.id,
        groupName: group.name,
        items: [],
      };
      section.items.push(recipe);
      sections.set(group.id, section);
    }
  }
  return [...sections.values()].sort((a, b) => a.groupName.localeCompare(b.groupName, "pl"));
}
