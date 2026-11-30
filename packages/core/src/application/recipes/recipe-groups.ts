import { randomUUID } from "node:crypto";
import {
  invariant,
  RECIPE_GROUP_NAME_MAX_LENGTH,
  RecipeGroup,
  type RecipeGroupId,
  type RecipeGroupRepository,
  type RecipeRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../errors";
import type { RecipeGroupDto } from "./dto";

/** Use case'y słownika grup przepisów (etykiety: nazwa, bez kolejności i statusu). */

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

export const recipeGroupIdInput = z.object({ groupId: z.uuid() });
export type RecipeGroupIdInput = z.input<typeof recipeGroupIdInput>;

/** Grupy po nazwie, z liczbą przepisów. */
export class ListRecipeGroups {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(): Promise<RecipeGroupDto[]> {
    const groups = await this.groups.findAll();
    const counts = await this.groups.countRecipes(groups.map((g) => g.id));
    return groups.map((g) => ({ id: g.id, name: g.name, recipeCount: counts.get(g.id) ?? 0 }));
  }
}

export class CreateRecipeGroup {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(rawInput: CreateRecipeGroupInput): Promise<{ id: string }> {
    const { name } = createRecipeGroupInput.parse(rawInput);
    await assertNameFree(this.groups, name);
    const group = RecipeGroup.create({ id: randomUUID() as RecipeGroupId, name });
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

/**
 * Usunięcie grupy odpina ją od przepisów. Zablokowane, jeśli któryś przepis zostałby bez grupy
 * (reguła: co najmniej jedna); komunikat wymienia te przepisy.
 */
export class DeleteRecipeGroup {
  constructor(
    private readonly groups: RecipeGroupRepository,
    private readonly recipes: RecipeRepository,
  ) {}

  async execute(rawInput: RecipeGroupIdInput): Promise<void> {
    const group = await load(this.groups, recipeGroupIdInput.parse(rawInput).groupId);
    const members = await this.recipes.findAll({ groupId: group.id });
    const orphans = members.filter((recipe) => !recipe.hasOtherGroupThan(group.id));
    const names = orphans.map((r) => `„${r.name}”`).join(", ");
    invariant(
      orphans.length === 0,
      orphans.length === 1
        ? `Nie można usunąć grupy „${group.name}”: to jedyna grupa przepisu ${names}. Dodaj mu najpierw inną grupę.`
        : `Nie można usunąć grupy „${group.name}”: to jedyna grupa przepisów ${names}. Dodaj im najpierw inną grupę.`,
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
