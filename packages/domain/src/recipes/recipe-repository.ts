import type { RecipeGroupId, RecipeId } from "../shared/ids";
import type { Recipe } from "./recipe";
import type { RecipeGroup } from "./recipe-group";

/** Port: odczyt i zapis przepisów. Implementacja w `packages/core` (infrastruktura). */
export interface RecipeRepository {
  findById(id: RecipeId): Promise<Recipe | null>;
  /** Z filtrem `groupId`: przepisy przypisane do tej grupy. */
  findAll(filter?: { groupId?: RecipeGroupId }): Promise<Recipe[]>;
}

/** Port: słownik grup przepisów. */
export interface RecipeGroupRepository {
  /** Po nazwie (`sortRecipeGroups`). */
  findAll(): Promise<RecipeGroup[]>;
  findById(id: RecipeGroupId): Promise<RecipeGroup | null>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: RecipeGroupId): Promise<boolean>;
  save(group: RecipeGroup): Promise<void>;
  /** Usuwa grupę razem z przypisaniami (regułę „przepis zachowa inną grupę” sprawdza use case). */
  delete(id: RecipeGroupId): Promise<void>;
  /** Liczba przepisów przypisanych do każdej grupy (brak klucza = 0). */
  countRecipes(ids: readonly RecipeGroupId[]): Promise<Map<RecipeGroupId, number>>;
}
