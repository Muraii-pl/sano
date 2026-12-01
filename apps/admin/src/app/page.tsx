import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import Link from "next/link";
import { Suspense } from "react";
import { RecipeList } from "@/features/recipes/recipe-list";
import { RecipeTableSkeleton } from "@/features/recipes/recipe-table";

export default function RecipesPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <NotebookHeader
        title="Przepisy"
        width="wide"
        actions={
          <Link href="/przepisy/nowy" className={buttonStyles()}>
            Dodaj przepis
          </Link>
        }
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6"
      >
        {/* searchParams to Promise (dane z żądania): czytamy je w Suspense, jak przy produktach. */}
        <Suspense fallback={<RecipeTableSkeleton />}>
          {searchParams.then((params) => (
            <RecipeList params={params} />
          ))}
        </Suspense>
      </main>
    </>
  );
}
