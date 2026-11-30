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
  /** Po nazwie (po polsku, liczby rosnąco: „Do 450 kcal” przed „Do 1000 kcal”). */
  findAll(): Promise<RecipeGroup[]>;
  findById(id: RecipeGroupId): Promise<RecipeGroup | null>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: RecipeGroupId): Promise<boolean>;
  save(group: RecipeGroup): Promise<void>;
  /**
   * Usuwa grupę razem z przypisaniami, ale tylko jeśli żaden przepis nie zostałby bez grupy
   * (reguła: co najmniej jedna). Sprawdzenie i usunięcie są atomowe (równoległe usunięcia dwóch
   * ostatnich grup przepisu nie przejdą obu). Zwraca przepisy, które blokują usunięcie (pusta
   * lista = usunięto).
   */
  deleteKeepingRecipesGrouped(id: RecipeGroupId): Promise<{ id: RecipeId; name: string }[]>;
  /** Liczba przepisów przypisanych do każdej grupy (brak klucza = 0). */
  countRecipes(ids: readonly RecipeGroupId[]): Promise<Map<RecipeGroupId, number>>;
}
