import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { MeasureUnitsTable } from "@/features/measures/measure-units-table";

export const metadata: Metadata = { title: "Miary" };

export default function MeasureUnitsPage() {
  return (
    <>
      <NotebookHeader
        title="Miary"
        description="Słownik miar domowych. Wagę miary ustawiasz przy produkcie."
        width="wide"
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6"
      >
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="bg-ink-soft rounded-control h-48 max-w-2xl animate-pulse"
            />
          }
        >
          <MeasureUnitsTable />
        </Suspense>
      </main>
    </>
  );
}
