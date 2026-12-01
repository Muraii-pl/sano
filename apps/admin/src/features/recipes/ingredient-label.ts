import type { RecipeProductOptionDto } from "@sano/core";
import { formatGrams } from "@sano/core/format";

/** Opis wiersza składnika lub zamiennika do podglądu, np. „Banan: 120 g, miara: sztuka”. */
export function ingredientLabel(
  products: readonly RecipeProductOptionDto[],
  row: { productId: string; grams: number; measureId?: string },
): string {
  const product = products.find((p) => p.id === row.productId);
  const measure = product?.measures.find((m) => m.id === row.measureId);
  const name = product?.name ?? "Nieznany produkt";
  return `${name}: ${formatGrams(row.grams)}${measure ? `, miara: ${measure.name}` : ""}`;
}
