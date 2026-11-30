import { getCore } from "@sano/core";
import { connection } from "next/server";
import { PRODUCT_FORM_LIMITS } from "./form-limits";
import { ProductForm } from "./product-form";

/** Formularz nowego produktu: słownik miar z bazy, więc czytany przy żądaniu (w `<Suspense>`). */
export async function NewProductForm() {
  await connection();
  const units = await getCore().listMeasureUnits.execute();
  return <ProductForm limits={PRODUCT_FORM_LIMITS} units={units} />;
}
