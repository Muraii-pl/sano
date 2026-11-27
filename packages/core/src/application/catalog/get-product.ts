import type { ProductId, ProductRepository, SettingsRepository } from "@sano/domain";
import { NotFoundError } from "../errors";
import type { ProductDetailsDto } from "./dto";
import { toProductDetailsDto } from "./product-dto-mapping";
import { productIdInput, type ProductIdInput } from "./product-input";

/** Use case: produkt do formularza admina, z przepisami, które go używają, i kontrolą kcal. */
export class GetProduct {
  constructor(
    private readonly products: ProductRepository,
    private readonly settings: SettingsRepository,
  ) {}

  async execute(rawInput: ProductIdInput): Promise<ProductDetailsDto> {
    const id = productIdInput.parse(rawInput).productId as ProductId;
    const [product, usages, measureUsages, settings] = await Promise.all([
      this.products.findById(id),
      this.products.usages(id),
      this.products.countMeasureUsages(id),
      this.settings.get(),
    ]);
    if (!product) throw new NotFoundError("Produkt", id);
    return toProductDetailsDto(product, usages, measureUsages, settings);
  }
}
