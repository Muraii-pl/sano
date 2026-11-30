import { randomUUID } from "node:crypto";
import {
  DomainError,
  RECIPE_GROUP_NAME_MAX_LENGTH,
  RecipeGroup,
  type RecipeGroupId,
  type RecipeGroupRepository,
} from "@sano/domain";
import { z } from "zod";
import { formatCount } from "../../presentation/format";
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

/** Ile nazw przepisów wymienić w komunikacie blokady; resztę jako licznik. */
const MAX_LISTED_RECIPES = 3;
const OTHERS = { one: "innego", few: "innych", many: "innych" };

/**
 * Usunięcie grupy odpina ją od przepisów. Zablokowane, jeśli któryś przepis zostałby bez grupy
 * (reguła: co najmniej jedna); sprawdzenie i usunięcie są atomowe w repozytorium.
 */
export class DeleteRecipeGroup {
  constructor(private readonly groups: RecipeGroupRepository) {}

  async execute(rawInput: RecipeGroupIdInput): Promise<void> {
    const group = await load(this.groups, recipeGroupIdInput.parse(rawInput).groupId);
    const orphans = await this.groups.deleteKeepingRecipesGrouped(group.id);
    if (orphans.length === 0) return;
    const listed = orphans.slice(0, MAX_LISTED_RECIPES).map((r) => `„${r.name}”`);
    const rest = orphans.length - listed.length;
    const names =
      rest > 0 ? `${listed.join(", ")} i ${formatCount(rest, OTHERS)}` : listed.join(", ");
    throw new DomainError(
      `Nie można usunąć grupy „${group.name}”: to jedyna grupa ${orphans.length === 1 ? "przepisu" : "przepisów"} ${names}.`,
    );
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
