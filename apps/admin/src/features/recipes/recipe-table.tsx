import { getCore } from "@sano/core";
import { formatKcal, formatMacro } from "@sano/core/format";
import { connection } from "next/server";

/** Tabela wszystkich przepisów. Czytana przy każdym żądaniu, `next build` nie łączy się z bazą. */
export async function RecipeTable() {
  await connection();
  const recipes = await getCore().listRecipes.execute();

  if (recipes.length === 0) {
    return <p className="text-stone-500">Brak przepisów.</p>;
  }

  return (
    <table className="w-full border-collapse text-left text-sm">
      <thead className="border-b border-stone-200 text-stone-500 dark:border-stone-800">
        <tr>
          <th className="py-2 pr-4 font-medium">Nazwa</th>
          <th className="py-2 pr-4 font-medium">Grupa</th>
          <th className="py-2 pr-4 text-right font-medium">Czas</th>
          <th className="py-2 pr-4 text-right font-medium">kcal / porcja</th>
          <th className="py-2 text-right font-medium">B / T / W</th>
        </tr>
      </thead>
      <tbody>
        {recipes.map((recipe) => {
          const n = recipe.nutritionPerServing;
          return (
            <tr key={recipe.id} className="border-b border-stone-100 dark:border-stone-900">
              <td className="py-3 pr-4 font-medium">{recipe.name}</td>
              <td className="py-3 pr-4">{recipe.groupName}</td>
              <td className="py-3 pr-4 text-right tabular-nums">{recipe.totalTimeMinutes} min</td>
              <td className="py-3 pr-4 text-right tabular-nums">{formatKcal(n.kcal)}</td>
              <td className="py-3 text-right tabular-nums">
                {formatMacro(n.protein)} / {formatMacro(n.fat)} / {formatMacro(n.carbs)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function RecipeTableSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Wczytywanie przepisów">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-10 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
      ))}
    </div>
  );
}
