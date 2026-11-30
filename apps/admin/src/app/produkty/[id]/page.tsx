import type { Metadata } from "next";
import { Suspense } from "react";
import { loadProduct } from "@/features/products/load-product";
import { ProductDetails, ProductDetailsSkeleton } from "@/features/products/product-details";

export default function ProductPage({ params, searchParams }: PageProps<"/produkty/[id]">) {
  return (
    <Suspense fallback={<ProductDetailsSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id }, query]) => (
        <ProductDetails id={id} justCreated={query.dodano === "1"} />
      ))}
    </Suspense>
  );
}

export async function generateMetadata({ params }: PageProps<"/produkty/[id]">): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(id);
  return { title: product.name };
}
