import { getAdminCore } from "@sano/core/admin";
import { connection } from "next/server";
import { PRODUCT_FORM_LIMITS } from "./form-limits";
import { ProductForm } from "./product-form";

/** Formularz nowego produktu: słownik miar z bazy, więc czytany przy żądaniu (w `<Suspense>`). */
export async function NewProductForm() {
  await connection();
  const units = await getAdminCore().catalog.measureUnits.list.execute();
  return <ProductForm limits={PRODUCT_FORM_LIMITS} units={units} />;
}
