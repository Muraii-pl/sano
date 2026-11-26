import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { Suspense } from "react";
import { RecipeTable, RecipeTableSkeleton } from "@/features/recipes/recipe-table";

export default function RecipesPage() {
  return (
    <>
      <NotebookHeader title="Przepisy" width="wide" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Suspense fallback={<RecipeTableSkeleton />}>
          <RecipeTable />
        </Suspense>
      </main>
    </>
  );
}
