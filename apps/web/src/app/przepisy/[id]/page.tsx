import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeDetails, RecipeDetailsSkeleton } from "@/features/recipes/recipe-details";
import { loadRecipe } from "@/features/recipes/load-recipe";

/**
 * Szczegóły przepisu: `/przepisy/<id>?porcje=4`.
 * `params` i `searchParams` to dane czasu żądania (Cache Components), więc czytamy je
 * dopiero wewnątrz <Suspense>. Statyczna powłoka to sam szkielet strony.
 */
export default function RecipePage({ params, searchParams }: PageProps<"/przepisy/[id]">) {
  return (
    <Suspense fallback={<RecipeDetailsSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id }, query]) => (
        <RecipeDetails id={id} servingsParam={query.porcje} />
      ))}
    </Suspense>
  );
}

/** Tytuł karty z nazwą przepisu. Ten sam odczyt co strona (React `cache`), bez drugiego zapytania. */
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/przepisy/[id]">): Promise<Metadata> {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const recipe = await loadRecipe(id, query.porcje);
  return { title: recipe.name };
}
