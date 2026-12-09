import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { PhotoShowcase } from "@/features/ui-showcase/photo-showcase";
import { SelectShowcase } from "@/features/ui-showcase/select-showcase";

export const metadata: Metadata = { title: "Komponenty" };

/** Strona robocza: podgląd wspólnych komponentów `@sano/ui` przed użyciem ich w formularzach. */
export default function ComponentsPage() {
  return (
    <>
      <NotebookHeader
        title="Komponenty"
        description="Podgląd list wyboru z @sano/ui/select i zdjęcia potrawy. Strona robocza, bez danych z bazy."
        width="wide"
      />
      <main id={MAIN_CONTENT_ID} className="mx-auto grid w-full max-w-5xl flex-1 gap-10 px-4 py-6">
        <PhotoShowcase />
        <SelectShowcase />
      </main>
    </>
  );
}
