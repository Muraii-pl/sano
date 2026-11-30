import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeGroupsTable } from "@/features/recipe-groups/recipe-groups-table";

export const metadata: Metadata = { title: "Grupy przepisów" };

export default function RecipeGroupsPage() {
  return (
    <>
      <NotebookHeader
        title="Grupy przepisów"
        description="Etykiety przepisów, np. posiłek albo przedział kalorii. Przepis ma co najmniej jedną grupę."
        width="wide"
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6"
      >
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              className="bg-ink-soft rounded-control h-48 max-w-2xl animate-pulse"
            >
              <span className="sr-only">Wczytywanie grup…</span>
            </div>
          }
        >
          <RecipeGroupsTable />
        </Suspense>
      </main>
    </>
  );
}
