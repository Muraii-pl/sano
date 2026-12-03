import { getAdminCore } from "@sano/core/admin";
import { connection } from "next/server";
import { PRODUCT_FORM_LIMITS } from "./form-limits";
import { ProductForm } from "./product-form";

/**
 * Formularz nowego produktu: słownik miar i próg ostrzeżenia kcal z bazy, więc czytany przy
 * żądaniu (w `<Suspense>`).
 */
export async function NewProductForm() {
  await connection();
  const core = getAdminCore();
  const [units, settings] = await Promise.all([
    core.catalog.measureUnits.list.execute(),
    core.settings.get.execute(),
  ]);
  return (
    <ProductForm
      limits={PRODUCT_FORM_LIMITS}
      units={units}
      kcalTolerancePercent={settings.productKcalTolerancePercent}
    />
  );
}
