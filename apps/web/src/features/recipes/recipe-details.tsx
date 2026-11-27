import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import Link from "next/link";

interface RecipeDetailsProps {
  id: string;
  /** Surowa wartość `?porcje=` z adresu, walidowana przy ładowaniu przepisu. */
  servingsParam: string | string[] | undefined;
}

// TODO(krok 3–4): ładowanie przez `loadRecipe` i właściwe komponenty. Na razie stub trasy.
export async function RecipeDetails({ id, servingsParam }: RecipeDetailsProps) {
  return (
    <>
      <NotebookHeader title="Przepis" before={<BackLink />} />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <p>
          id: <code>{id}</code>, porcje: <code>{JSON.stringify(servingsParam ?? null)}</code>
        </p>
      </main>
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/"
      className="text-ink self-start text-sm font-bold underline-offset-4 hover:underline"
    >
      ← Przepisy
    </Link>
  );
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
