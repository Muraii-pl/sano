import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { BackToProducts } from "@/features/products/back-link";
import { Suspense } from "react";
import { NewProductForm } from "@/features/products/new-product-form";

export const metadata: Metadata = { title: "Nowy produkt" };

export default function NewProductPage() {
  return (
    <>
      <NotebookHeader
        title="Nowy produkt"
        description="Zapisany jako szkic. Do przepisów trafi po publikacji."
        before={<BackToProducts />}
        width="wide"
      />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="bg-ink-soft rounded-control h-64 max-w-3xl animate-pulse"
            />
          }
        >
          <NewProductForm />
        </Suspense>
      </main>
    </>
  );
}
