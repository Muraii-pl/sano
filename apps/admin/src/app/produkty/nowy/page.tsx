import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { BackToProducts } from "@/features/products/back-link";
import { PRODUCT_FORM_LIMITS } from "@/features/products/form-limits";
import { ProductForm } from "@/features/products/product-form";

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
        <ProductForm limits={PRODUCT_FORM_LIMITS} />
      </main>
    </>
  );
}
