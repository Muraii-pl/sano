import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { loadRecipe } from "./load-recipe";
import { RecipeView } from "./recipe-view";

interface RecipeDetailsProps {
  id: string;
  /** Surowa wartość `?porcje=` z adresu, walidowana przy ładowaniu przepisu. */
  servingsParam: string | string[] | undefined;
}

/** Ekran przepisu online: przepis z serwera przeliczony na porcje z `?porcje=`. */
export async function RecipeDetails({ id, servingsParam }: RecipeDetailsProps) {
  const recipe = await loadRecipe(id, servingsParam);
  return <RecipeView recipe={recipe} />;
}

export function RecipeDetailsSkeleton() {
  return (
    <>
      <NotebookHeader title={<span className="sr-only">Wczytywanie przepisu…</span>} />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto w-full max-w-md flex-1 px-4 py-6"
        aria-busy="true"
      >
        <div className="bg-ink-soft rounded-control h-40 animate-pulse" />
      </main>
    </>
  );
}
