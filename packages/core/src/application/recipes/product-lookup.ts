import { DomainError, type Product, type ProductId, type ProductRepository, type Recipe } from "@sano/domain";

/** Ładuje wszystkie produkty potrzebne do przeliczeń podanych przepisów. */
export async function loadProductsFor(
  recipes: readonly Recipe[],
  products: ProductRepository,
): Promise<Map<ProductId, Product>> {
  const ids = [...new Set(recipes.flatMap((r) => r.referencedProductIds()))];
  const found = await products.findByIds(ids);
  const byId = new Map(found.map((p) => [p.id, p]));
  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length > 0) throw new DomainError(`Brak produktów w katalogu: ${missing.join(", ")}`);
  return byId;
}

export function nameOf(products: ReadonlyMap<ProductId, Product>, id: ProductId): string {
  const product = products.get(id);
  if (!product) throw new DomainError(`Brak produktu ${id}`);
  return product.name;
}
