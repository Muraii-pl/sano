import { getCore } from "@sano/core";
import { formatKcal, formatMacro, formatMinutes } from "@sano/core/format";
import { connection } from "next/server";

/** Tabela wszystkich przepisów. Czytana przy każdym żądaniu, `next build` nie łączy się z bazą. */
export async function RecipeTable() {
  await connection();
  const recipes = await getCore().listRecipes.execute();

  if (recipes.length === 0) {
    return <p className="text-muted">Nie ma jeszcze przepisów.</p>;
  }

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Przepisy z kcal i makroskładnikami na porcję</caption>
      <thead className="border-graphite text-muted border-b-2">
        <tr>
          <th scope="col" className="py-2 pr-4 font-bold">
            Nazwa
          </th>
          <th scope="col" className="py-2 pr-4 font-bold">
            Grupy
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Czas
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            kcal / porcja
          </th>
          <th scope="col" className="py-2 text-right font-bold">
            B / T / W
          </th>
        </tr>
      </thead>
      <tbody className="divide-line divide-y">
        {recipes.map((recipe) => {
          const n = recipe.nutritionPerServing;
          return (
            <tr key={recipe.id}>
              <td className="py-2 pr-4 font-bold">{recipe.name}</td>
              <td className="py-2 pr-4">{recipe.groups.map((g) => g.name).join(", ")}</td>
              <td className="py-2 pr-4 text-right">{formatMinutes(recipe.totalTimeMinutes)}</td>
              <td className="py-2 pr-4 text-right">{formatKcal(n.kcal)}</td>
              <td className="py-2 text-right">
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
    <div className="flex flex-col gap-2" role="status" aria-busy="true">
      <span className="sr-only">Wczytywanie przepisów…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="bg-ink-soft rounded-control h-8 animate-pulse" />
      ))}
    </div>
  );
}
