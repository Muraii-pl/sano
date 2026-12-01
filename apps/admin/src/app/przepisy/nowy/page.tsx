import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BackToRecipes, NewRecipeForm } from "@/features/recipes/recipe-page";

export const metadata: Metadata = { title: "Nowy przepis" };

export default function NewRecipePage() {
  return (
    <>
      <NotebookHeader
        title="Nowy przepis"
        description="Zapisany jako szkic, może być niepełny. W aplikacji pojawi się po publikacji."
        before={<BackToRecipes />}
        width="wide"
      />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              className="bg-ink-soft rounded-control h-96 max-w-3xl animate-pulse"
            >
              <span className="sr-only">Wczytywanie formularza…</span>
            </div>
          }
        >
          <NewRecipeForm />
        </Suspense>
      </main>
    </>
  );
}
