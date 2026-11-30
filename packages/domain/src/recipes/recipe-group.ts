import { invariant } from "../shared/domain-error";
import type { RecipeGroupId } from "../shared/ids";

export const RECIPE_GROUP_NAME_MAX_LENGTH = 50;

/**
 * Grupa przepisów (słownik etykiet), np. „Śniadania”, „Do 450 kcal”. Przepis ma co najmniej jedną
 * grupę i może mieć kilka. Bez cyklu życia i bez ustawianej kolejności (lista po nazwie).
 * Usunięcie odpina grupę od przepisów, o ile każdy zachowa inną (`Recipe.hasOtherGroupThan`).
 */
export class RecipeGroup {
  private constructor(
    readonly id: RecipeGroupId,
    readonly name: string,
  ) {}

  static create({ id, name }: { id: RecipeGroupId; name: string }): RecipeGroup {
    const trimmed = name.trim();
    invariant(trimmed.length > 0, "Nazwa grupy nie może być pusta");
    invariant(
      trimmed.length <= RECIPE_GROUP_NAME_MAX_LENGTH,
      `Nazwa grupy może mieć najwyżej ${RECIPE_GROUP_NAME_MAX_LENGTH} znaków`,
    );
    return new RecipeGroup(id, trimmed);
  }

  /** Odtworzenie z bazy bez reguł formularza (jak `Product.restore`): zła nazwa nie wyłączy web. */
  static restore({ id, name }: { id: RecipeGroupId; name: string }): RecipeGroup {
    return new RecipeGroup(id, name);
  }

  rename(name: string): RecipeGroup {
    return RecipeGroup.create({ id: this.id, name });
  }
}

/** Lista grup po nazwie (po polsku). */
export function sortRecipeGroups(groups: readonly RecipeGroup[]): RecipeGroup[] {
  return [...groups].sort((a, b) => a.name.localeCompare(b.name, "pl-PL"));
}
