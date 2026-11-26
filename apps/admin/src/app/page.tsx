import { Suspense } from "react";
import { RecipeTable, RecipeTableSkeleton } from "@/features/recipes/recipe-table";

export default function RecipesPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-8 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Przepisy</h1>
      <Suspense fallback={<RecipeTableSkeleton />}>
        <RecipeTable />
      </Suspense>
    </main>
  );
}
