import type { ProductId, RecipeId } from "../shared/ids";
import type { Product, ProductStatus } from "./product";

export interface ProductFilter {
  /** Fragment nazwy, bez rozróżniania wielkości liter. */
  readonly query?: string;
  readonly status?: ProductStatus;
}

/** Przepis, w którym produkt występuje (jako składnik, zamiennik albo oba). */
export interface ProductUsage {
  readonly recipeId: RecipeId;
  readonly recipeName: string;
  readonly asIngredient: boolean;
  readonly asSubstitute: boolean;
}

/** Port: dostęp do katalogu produktów. Implementacja w warstwie infrastruktury (`packages/core`). */
export interface ProductRepository {
  findByIds(ids: readonly ProductId[]): Promise<Product[]>;
  findById(id: ProductId): Promise<Product | null>;
  /** Posortowane po nazwie. */
  findAll(filter?: ProductFilter): Promise<Product[]>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: ProductId): Promise<boolean>;
  /**
   * Zapis produktu. Miary aktualizowane po id, żeby przepisy nie straciły powiązania.
   * Bez `expectedStatus`: nowy produkt. Z nim: zmiana istniejącego, tylko jeśli w bazie nadal ma
   * status odczytany przed zmianą (inaczej konflikt), więc równoległy zapis nie cofnie publikacji.
   */
  save(product: Product, expectedStatus?: ProductStatus): Promise<void>;
  /**
   * Sama zmiana statusu (bez treści), tylko jeśli w bazie nadal jest `from` (inaczej konflikt).
   * O tym, czy przejście jest dozwolone, decyduje wcześniej domena.
   */
  changeStatus(id: ProductId, from: ProductStatus, to: ProductStatus): Promise<void>;
  /** Usunięcie, tylko jeśli w bazie nadal ma podany status (inaczej konflikt). */
  delete(id: ProductId, expectedStatus: ProductStatus): Promise<void>;
  /** Przepisy używające produktu, posortowane po nazwie. */
  usages(id: ProductId): Promise<ProductUsage[]>;
  /** Liczba przepisów używających każdego z produktów (brak klucza = 0). */
  countUsages(ids: readonly ProductId[]): Promise<Map<ProductId, number>>;
}
