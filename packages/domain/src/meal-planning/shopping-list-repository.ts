import type { ProfileId, ShoppingListId } from "../shared/ids";
import type { ShoppingList } from "./shopping-list";

/** Port: listy zakupów. Implementacja w `packages/core` (infrastruktura). */
export interface ShoppingListRepository {
  findById(id: ShoppingListId): Promise<ShoppingList | null>;
  /** Bieżąca lista właściciela (najwyżej jedna). */
  findByOwner(ownerId: ProfileId): Promise<ShoppingList | null>;
  /** Listy innych profili udostępnione temu profilowi. */
  findSharedWith(profileId: ProfileId): Promise<ShoppingList[]>;
  /**
   * Zapis listy. Niezapisana (`list.isSaved` false): utworzenie, a `replaces` (bieżąca lista
   * właściciela) jest usuwana w tej samej transakcji, tylko jeśli w bazie nadal jest jej wersja.
   * Bez `replaces`, gdy właściciel ma już listę: konflikt. Zapisana: tylko jeśli w bazie nadal
   * jest `list.version`.
   */
  save(list: ShoppingList, replaces?: ShoppingList): Promise<void>;
  /** Usunięcie, tylko jeśli w bazie nadal jest `list.version`. */
  delete(list: ShoppingList): Promise<void>;
}
