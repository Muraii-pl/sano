import {
  checkKcalConsistency,
  type AppSettings,
  type HouseholdMeasureId,
  type Product,
  type ProductUsage,
} from "@sano/domain";
import type { ProductDetailsDto } from "./dto";

/** Produkt → DTO szczegółów: miary z licznikami użyć, przepisy, kontrola kcal i dozwolone operacje. */
export function toProductDetailsDto(
  product: Product,
  usages: ProductUsage[],
  measureUsages: Map<HouseholdMeasureId, number>,
  settings: AppSettings,
): ProductDetailsDto {
  const check = checkKcalConsistency(product.nutritionPer100g, settings.productKcalTolerance);
  return {
    id: product.id,
    name: product.name,
    status: product.status,
    nutritionPer100g: { ...product.nutritionPer100g },
    measures: product.measures.map((m) => ({
      id: m.id,
      unitId: m.unitId,
      name: m.name,
      grams: m.grams.value,
      usageCount: measureUsages.get(m.id) ?? 0,
    })),
    usages: usages.map((u) => ({ ...u })),
    kcalCheck: {
      expectedKcal: check.expectedKcal,
      difference: check.difference,
      deviation: Number.isFinite(check.deviation) ? check.deviation : null,
      consistent: check.consistent,
      tolerancePercent: settings.productKcalTolerancePercent,
    },
    can: {
      edit: product.isEditable(),
      delete: product.canBeDeleted(),
      publish: product.status === "DRAFT",
      archive: product.status === "PUBLISHED",
    },
  };
}
