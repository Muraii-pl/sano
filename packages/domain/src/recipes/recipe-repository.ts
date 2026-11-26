import type { RecipeGroupId, RecipeId } from "../shared/ids";
import type { Recipe } from "./recipe";
import type { RecipeGroup } from "./recipe-group";

/** Port: odczyt i zapis przepisów. Implementacja w `packages/core` (infrastruktura). */
export interface RecipeRepository {
  findById(id: RecipeId): Promise<Recipe | null>;
  findAll(filter?: { groupId?: RecipeGroupId }): Promise<Recipe[]>;
}

export interface RecipeGroupRepository {
  findAll(): Promise<RecipeGroup[]>;
}
