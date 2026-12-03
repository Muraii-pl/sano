import {
  checkKcalConsistency,
  type AppSettings,
  type Product,
  type ProductUsage,
} from "@sano/domain";
import type { ProductDetailsDto } from "./dto";
import { toKcalCheckDto } from "./kcal-check-dto";

/** Produkt → DTO szczegółów: miary, przepisy, kontrola kcal i dozwolone operacje. */
export function toProductDetailsDto(
  product: Product,
  usages: ProductUsage[],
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
    })),
    usages: usages.map((u) => ({ ...u })),
    kcalCheck: toKcalCheckDto(
      check,
      product.nutritionPer100g.kcal,
      settings.productKcalTolerancePercent,
    ),
    can: {
      edit: product.isEditable(),
      delete: product.canBeDeleted(),
      publish: product.canBePublished(),
      archive: product.canBeArchived(),
    },
  };
}
