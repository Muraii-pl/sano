import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import Link from "next/link";

export default function MealNotFound() {
  return (
    <>
      <NotebookHeader title="Nie ma takiego posiłku" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <p className="mb-6">Plan tego dnia nie ma posiłku o tym numerze.</p>
        <Link href="/" className={buttonStyles({ variant: "secondary" })}>
          Wróć do planu dnia
        </Link>
      </main>
    </>
  );
}
