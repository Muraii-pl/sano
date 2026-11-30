import type { RecipeGroupId, RecipeId } from "../shared/ids";
import type { Recipe } from "./recipe";
import type { RecipeGroup } from "./recipe-group";

/** Port: odczyt i zapis przepisów. Implementacja w `packages/core` (infrastruktura). */
export interface RecipeRepository {
  findById(id: RecipeId): Promise<Recipe | null>;
  findAll(filter?: { groupId?: RecipeGroupId }): Promise<Recipe[]>;
}

/** Port: słownik grup przepisów. */
export interface RecipeGroupRepository {
  /** W kolejności wyświetlania (`sortRecipeGroups`). */
  findAll(): Promise<RecipeGroup[]>;
  findById(id: RecipeGroupId): Promise<RecipeGroup | null>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: RecipeGroupId): Promise<boolean>;
  /** Tworzy albo zmienia grupę (nazwa i pozycja). */
  save(group: RecipeGroup): Promise<void>;
  /** Zapisuje nowe pozycje kilku grup w jednej transakcji. */
  saveOrder(groups: readonly RecipeGroup[]): Promise<void>;
  /** Usuwa grupę; zajętą przez przepisy odrzuca (w bazie `onDelete: Restrict`). */
  delete(id: RecipeGroupId): Promise<void>;
  /** Liczba przepisów w każdej grupie (brak klucza = 0). */
  countRecipes(ids: readonly RecipeGroupId[]): Promise<Map<RecipeGroupId, number>>;
}
