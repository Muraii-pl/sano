import { randomUUID } from "node:crypto";
import {
  invariant,
  moveRecipeGroup,
  RECIPE_GROUP_NAME_MAX_LENGTH,
  RecipeGroup,
  type RecipeGroupId,
  type RecipeGroupRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../errors";
import { formatCount } from "../../presentation/format";
import type { RecipeGroupDto } from "./dto";

/** Use case'y słownika grup przepisów (nazwa i kolejność, bez statusu). */

const RECIPES = { one: "przepis", few: "przepisy", many: "przepisów" };

const groupName = z
  .string()
  .trim()
  .min(1, "Podaj nazwę grupy")
  .max(
    RECIPE_GROUP_NAME_MAX_LENGTH,
    `Nazwa grupy: najwyżej ${RECIPE_GROUP_NAME_MAX_LENGTH} znaków`,
  );

export const createRecipeGroupInput = z.object({ name: groupName });
export type CreateRecipeGroupInput = z.input<typeof createRecipeGroupInput>;

export const renameRecipeGroupInput = z.object({ groupId: z.uuid(), name: groupName });
export type RenameRecipeGroupInput = z.input<typeof renameRecipeGroupInput>;

export const moveRecipeGroupInput = z.object({
  groupId: z.uuid(),
  direction: z.enum(["up", "down"]),
});
export type MoveRecipeGroupInput = z.input<typeof moveRecipeGroupInput>;

export const recipeGroupIdInput = z.object({ groupId: z.uuid() });
export type RecipeGroupIdInput = z.input<typeof recipeGroupIdInput>;

/** Grupy w kolejności wyświetlania, z liczbą przepisów. */
export class ListRecipeGroups {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(): Promise<RecipeGroupDto[]> {
    const groups = await this.groups.findAll();
    const counts = await this.groups.countRecipes(groups.map((g) => g.id));
    return groups.map((g) => ({ id: g.id, name: g.name, recipeCount: counts.get(g.id) ?? 0 }));
  }
}

/** Nowa grupa trafia na koniec listy. */
export class CreateRecipeGroup {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(rawInput: CreateRecipeGroupInput): Promise<{ id: string }> {
    const { name } = createRecipeGroupInput.parse(rawInput);
    await assertNameFree(this.groups, name);
    const existing = await this.groups.findAll();
    const position = existing.reduce((max, g) => Math.max(max, g.position + 1), 0);
    const group = RecipeGroup.create({ id: randomUUID() as RecipeGroupId, name, position });
    await this.groups.save(group);
    return { id: group.id };
  }
}

/** Zmiana nazwy działa od razu w web (przepisy trzymają id grupy, nie nazwę). */
export class RenameRecipeGroup {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(rawInput: RenameRecipeGroupInput): Promise<void> {
    const input = renameRecipeGroupInput.parse(rawInput);
    const group = await load(this.groups, input.groupId);
    await assertNameFree(this.groups, input.name, group.id);
    await this.groups.save(group.rename(input.name));
  }
}

/** Przesunięcie o jedno miejsce; reguły (krawędź listy, numeracja od nowa) są w domenie. */
export class MoveRecipeGroup {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(rawInput: MoveRecipeGroupInput): Promise<void> {
    const input = moveRecipeGroupInput.parse(rawInput);
    const all = await this.groups.findAll();
    if (!all.some((g) => g.id === input.groupId)) throw new NotFoundError("Grupa", input.groupId);
    const changed = moveRecipeGroup(all, input.groupId as RecipeGroupId, input.direction);
    await this.groups.saveOrder(changed);
  }
}

/** Usunąć można tylko grupę bez przepisów. */
export class DeleteRecipeGroup {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(rawInput: RecipeGroupIdInput): Promise<void> {
    const group = await load(this.groups, recipeGroupIdInput.parse(rawInput).groupId);
    const count = (await this.groups.countRecipes([group.id])).get(group.id) ?? 0;
    invariant(
      count === 0,
      `Nie można usunąć grupy „${group.name}”: ma ${formatCount(count, RECIPES)}`,
    );
    await this.groups.delete(group.id);
  }
}

async function load(groups: RecipeGroupRepository, id: string): Promise<RecipeGroup> {
  const group = await groups.findById(id as RecipeGroupId);
  if (!group) throw new NotFoundError("Grupa", id);
  return group;
}

async function assertNameFree(
  groups: RecipeGroupRepository,
  name: string,
  exceptId?: RecipeGroupId,
) {
  if (await groups.isNameTaken(name, exceptId)) {
    throw new ConflictError(`Grupa „${name.trim()}” już istnieje`, "name");
  }
}
