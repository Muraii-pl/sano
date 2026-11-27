import { PRODUCT_STATUSES, type ProductRepository } from "@sano/domain";
import { z } from "zod";
import type { ProductSummaryDto } from "./dto";

export const listProductsInput = z.object({
  query: z.string().trim().max(100).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
});
export type ListProductsInput = z.input<typeof listProductsInput>;

/** Use case: katalog produktów dla admina (wszystkie statusy), z liczbą przepisów, które ich używają. */
export class ListProducts {
  constructor(private readonly products: ProductRepository) {}

  async execute(rawInput: ListProductsInput = {}): Promise<ProductSummaryDto[]> {
    const input = listProductsInput.parse(rawInput);
    const products = await this.products.findAll({
      query: input.query || undefined,
      status: input.status,
    });
    const usageCounts = await this.products.countUsages(products.map((p) => p.id));
    return products.map((product) => ({
      id: product.id,
      name: product.name,
      status: product.status,
      nutritionPer100g: { ...product.nutritionPer100g },
      measures: product.measures.map((m) => ({ name: m.name, grams: m.grams.value })),
      usageCount: usageCounts.get(product.id) ?? 0,
    }));
  }
}
