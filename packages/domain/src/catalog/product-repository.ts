import type { ProductId } from "../shared/ids";
import type { Product } from "./product";

/** Port: dostęp do katalogu produktów. Implementacja w warstwie infrastruktury (`packages/core`). */
export interface ProductRepository {
  findByIds(ids: readonly ProductId[]): Promise<Product[]>;
}
