import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import Link from "next/link";

export default function RecipeNotFound() {
  return (
    <>
      <NotebookHeader title="Nie ma takiego przepisu" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <p className="mb-6">Przepis mógł zostać usunięty albo link jest niepełny.</p>
        <Link href="/" className={buttonStyles({ variant: "secondary" })}>
          Wróć do listy przepisów
        </Link>
      </main>
    </>
  );
}
