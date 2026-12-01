import "server-only";
import { NotFoundError, ZodError, type ProductDetailsDto } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

/** Produkt do strony i metadanych (jeden odczyt na żądanie). Brak albo zły id → 404. */
export const loadProduct = cache(async (id: string): Promise<ProductDetailsDto> => {
  await connection();
  try {
    return await getAdminCore().catalog.products.get.execute({ productId: id });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ZodError) notFound();
    throw error;
  }
});
