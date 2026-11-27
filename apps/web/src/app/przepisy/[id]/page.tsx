import { Suspense } from "react";
import { RecipeDetails, RecipeDetailsSkeleton } from "@/features/recipes/recipe-details";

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
