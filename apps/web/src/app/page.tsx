import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { Suspense } from "react";
import { RecipeList, RecipeListSkeleton } from "@/features/recipes/recipe-list";

export default function HomePage() {
  return (
    <>
      <NotebookHeader title="Przepisy" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <Suspense fallback={<RecipeListSkeleton />}>
          <RecipeList />
        </Suspense>
      </main>
    </>
  );
}
