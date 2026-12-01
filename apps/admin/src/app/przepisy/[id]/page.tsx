import type { Metadata } from "next";
import { Suspense } from "react";
import { loadRecipeForm } from "@/features/recipes/load-recipe-form";
import { RecipePage, RecipePageSkeleton } from "@/features/recipes/recipe-page";

export default function EditRecipePage({ params, searchParams }: PageProps<"/przepisy/[id]">) {
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id }, query]) => (
        <RecipePage id={id} justCreated={query.dodano === "1"} />
      ))}
    </Suspense>
  );
}

export async function generateMetadata({ params }: PageProps<"/przepisy/[id]">): Promise<Metadata> {
  const { id } = await params;
  const form = await loadRecipeForm(id);
  return { title: form.recipe?.name ?? "Przepis" };
}
