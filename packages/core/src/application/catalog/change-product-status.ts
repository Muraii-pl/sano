import type { Product, ProductId, ProductRepository } from "@sano/domain";
import { invariant } from "@sano/domain";
import { NotFoundError } from "../errors";
import { productIdInput, type ProductIdInput } from "./product-input";

async function load(products: ProductRepository, rawInput: ProductIdInput): Promise<Product> {
  const id = productIdInput.parse(rawInput).productId as ProductId;
  const product = await products.findById(id);
  if (!product) throw new NotFoundError("Produkt", id);
  return product;
}

/** Use case: szkic → opublikowany. Od teraz produkt można wybrać w przepisie i nie można go edytować. */
export class PublishProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(input: ProductIdInput): Promise<void> {
    const product = await load(this.products, input);
    const published = product.publish();
    await this.products.changeStatus(product.id, product.status, published.status);
  }
}

/**
 * Use case: opublikowany → archiwalny. Istniejące przepisy zachowują produkt,
 * nowe nie mogą go wybrać. Listę przepisów do uzupełnienia o zamiennik daje `GetProduct`.
 */
export class ArchiveProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(input: ProductIdInput): Promise<void> {
    const product = await load(this.products, input);
    const archived = product.archive();
    await this.products.changeStatus(product.id, product.status, archived.status);
  }
}

/** Use case: usunięcie produktu. Domena dopuszcza tylko szkic (nie trafił do żadnego przepisu). */
export class DeleteProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(input: ProductIdInput): Promise<void> {
    const product = await load(this.products, input);
    invariant(
      product.canBeDeleted(),
      `Nie można usunąć produktu „${product.name}”: usunąć można tylko szkic, opublikowany zarchiwizuj`,
    );
    await this.products.delete(product.id, product.status);
  }
}
