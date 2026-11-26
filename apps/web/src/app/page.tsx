import { Suspense } from "react";
import { RecipeList, RecipeListSkeleton } from "@/features/recipes/recipe-list";

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <h1 className="mb-6 text-2xl font-semibold">Przepisy</h1>
      <Suspense fallback={<RecipeListSkeleton />}>
        <RecipeList />
      </Suspense>
    </main>
  );
}
