import { invariant } from "../shared/domain-error";
import type { RecipeGroupId } from "../shared/ids";

export const RECIPE_GROUP_NAME_MAX_LENGTH = 50;

/**
 * Grupa przepisów (słownik), np. „Śniadania”, „Desery i przekąski”. Przepis należy do jednej grupy.
 * Bez cyklu życia: zmiana nazwy działa od razu wszędzie, usunąć można tylko pustą.
 * `position` ustala kolejność wyświetlania (rosnąco).
 */
export class RecipeGroup {
  private constructor(
    readonly id: RecipeGroupId,
    readonly name: string,
    readonly position: number,
  ) {}

  static create({
    id,
    name,
    position,
  }: {
    id: RecipeGroupId;
    name: string;
    position: number;
  }): RecipeGroup {
    const trimmed = name.trim();
    invariant(trimmed.length > 0, "Nazwa grupy nie może być pusta");
    invariant(
      trimmed.length <= RECIPE_GROUP_NAME_MAX_LENGTH,
      `Nazwa grupy może mieć najwyżej ${RECIPE_GROUP_NAME_MAX_LENGTH} znaków`,
    );
    invariant(
      Number.isInteger(position) && position >= 0,
      `Niepoprawna pozycja grupy: ${position}`,
    );
    return new RecipeGroup(id, trimmed, position);
  }

  /** Odtworzenie z bazy bez reguł formularza (jak `Product.restore`): zła nazwa nie wyłączy web. */
  static restore({
    id,
    name,
    position,
  }: {
    id: RecipeGroupId;
    name: string;
    position: number;
  }): RecipeGroup {
    return new RecipeGroup(id, name, position);
  }

  rename(name: string): RecipeGroup {
    return RecipeGroup.create({ id: this.id, name, position: this.position });
  }

  at(position: number): RecipeGroup {
    return RecipeGroup.create({ id: this.id, name: this.name, position });
  }
}

/** Kolejność wyświetlania: po pozycji, przy remisie po nazwie (po polsku), żeby wynik był stabilny. */
export function sortRecipeGroups(groups: readonly RecipeGroup[]): RecipeGroup[] {
  return [...groups].sort(
    (a, b) => a.position - b.position || a.name.localeCompare(b.name, "pl-PL"),
  );
}

export type MoveDirection = "up" | "down";

/**
 * Przesuwa grupę o jedno miejsce i numeruje całą listę od nowa (0, 1, 2…), więc naprawia też
 * powtórzone pozycje (np. po równoległych przesunięciach). Zwraca tylko grupy, których pozycja
 * się zmieniła. Grupy na krawędzi listy nie da się przesunąć dalej.
 */
export function moveRecipeGroup(
  groups: readonly RecipeGroup[],
  id: RecipeGroupId,
  direction: MoveDirection,
): RecipeGroup[] {
  const ordered = sortRecipeGroups(groups);
  const index = ordered.findIndex((g) => g.id === id);
  invariant(index >= 0, `Nie ma grupy ${id}`);
  const target = direction === "up" ? index - 1 : index + 1;
  invariant(
    target >= 0 && target < ordered.length,
    direction === "up" ? "Grupa jest już pierwsza" : "Grupa jest już ostatnia",
  );
  [ordered[index], ordered[target]] = [ordered[target]!, ordered[index]!];
  return ordered
    .map((group, position) => (group.position === position ? null : group.at(position)))
    .filter((group): group is RecipeGroup => group !== null);
}
