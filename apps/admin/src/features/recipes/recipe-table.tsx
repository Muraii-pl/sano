import { type RecipeStatus } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { formatKcal, formatMacro, formatMinutes, recipeImageSources } from "@sano/core/format";
import { RecipePhoto, WarningIcon } from "@sano/ui";
import Link from "next/link";
import { connection } from "next/server";
import { StatusBadge } from "@/features/status/status-badge";

interface RecipeTableProps {
  query: string;
  status?: RecipeStatus;
  groupId?: string;
}

/** Tabela przepisów (wszystkie statusy) z filtrem z adresu. Czytana przy każdym żądaniu. */
export async function RecipeTable({ query, status, groupId }: RecipeTableProps) {
  await connection();
  const recipes = await getAdminCore().recipes.list.execute({ query, status, groupId });
  const filtered = query !== "" || status !== undefined || groupId !== undefined;

  if (recipes.length === 0) {
    return (
      <p className="text-muted">
        {filtered ? "Żaden przepis nie pasuje do filtrów." : "Nie ma jeszcze przepisów."}
      </p>
    );
  }

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="text-muted mb-2 text-left">
        {filtered
          ? `Pasujące przepisy: ${recipes.length}`
          : `Wszystkie przepisy: ${recipes.length}`}
        . Wartości odżywcze na porcję.
      </caption>
      <thead className="border-graphite text-muted border-b-2">
        <tr>
          <th scope="col" className="py-2 pr-4 font-bold">
            Nazwa
          </th>
          <th scope="col" className="py-2 pr-4 font-bold">
            Status
          </th>
          <th scope="col" className="py-2 pr-4 font-bold">
            Grupy
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Czas
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Składniki
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Kalorie
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Białko
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Tłuszcze
          </th>
          <th scope="col" className="py-2 text-right font-bold">
            Węglowodany
          </th>
        </tr>
      </thead>
      <tbody className="divide-line divide-y">
        {recipes.map((recipe) => {
          const n = recipe.nutritionPerServing;
          return (
            <tr key={recipe.id} className="hover:bg-ink-soft">
              <th scope="row" className="py-2 pr-4 font-bold">
                <span className="flex items-center gap-3">
                  {/* Miniatura ozdobna: nazwę czyta się z linku obok. */}
                  <RecipePhoto
                    source={
                      recipe.imageUrl ? recipeImageSources(recipe.imageUrl, "thumb") : undefined
                    }
                    size="thumb"
                  />
                  <Link
                    href={`/przepisy/${recipe.id}`}
                    className="text-ink underline-offset-4 hover:underline"
                  >
                    {recipe.name}
                  </Link>
                </span>
              </th>
              <td className="py-2 pr-4">
                <StatusBadge status={recipe.status} />
                {/* Poza nagłówkiem wiersza: czytnik nie dokleja tego tekstu do każdej komórki. */}
                {recipe.hasArchivedProduct ? (
                  <span className="text-margin mt-0.5 flex items-center gap-1 text-xs whitespace-nowrap">
                    <WarningIcon className="shrink-0" />
                    Ma archiwalny produkt
                  </span>
                ) : null}
              </td>
              <td className="py-2 pr-4">{recipe.groups.map((g) => g.name).join(", ")}</td>
              <td className="py-2 pr-4 text-right tabular-nums">
                {formatMinutes(recipe.totalTimeMinutes)}
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{recipe.ingredientCount}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatKcal(n.kcal)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatMacro(n.protein)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatMacro(n.fat)}</td>
              <td className="py-2 text-right tabular-nums">{formatMacro(n.carbs)}</td>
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
