import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductFilters } from "@/features/products/product-filters";
import { parseStatusParam } from "@/features/products/product-status";
import { ProductTable, ProductTableSkeleton } from "@/features/products/product-table";

export const metadata: Metadata = { title: "Produkty" };

export default function ProductsPage({ searchParams }: PageProps<"/produkty">) {
  return (
    <>
      <NotebookHeader
        title="Produkty"
        width="wide"
        actions={
          <Link href="/produkty/nowy" className={buttonStyles()}>
            Dodaj produkt
          </Link>
        }
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6"
      >
        {/* searchParams to Promise (dane z żądania): czytamy je w Suspense, jak w web. */}
        <Suspense fallback={<ProductTableSkeleton />}>
          {searchParams.then((params) => {
            const raw = Array.isArray(params.szukaj) ? params.szukaj[0] : params.szukaj;
            const query = (raw ?? "").trim().slice(0, 100);
            const status = parseStatusParam(params.status);
            return (
              <>
                {params.usunieto === "1" ? (
                  <p role="status" className="border-ink border-l-4 py-1 pl-3 font-bold">
                    Usunięto szkic produktu.
                  </p>
                ) : null}
                <ProductFilters query={query} status={status} />
                <ProductTable query={query} status={status} />
              </>
            );
          })}
        </Suspense>
      </main>
    </>
  );
}
