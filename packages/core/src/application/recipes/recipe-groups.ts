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
    const blockers = await this.groups.deleteIfUnused(group.id);
    const reasons: string[] = [];
    if (blockers.recipes.length > 0) {
      const count = blockers.recipes.length;
      reasons.push(
        `to jedyna grupa ${count === 1 ? "przepisu" : "przepisów"} ${listNames(blockers.recipes)}`,
      );
    }
    if (blockers.profiles.length > 0) {
      const count = blockers.profiles.length;
      reasons.push(
        `jest w szablonie posiłków ${count === 1 ? "profilu" : "profili"} ${listNames(blockers.profiles)}`,
      );
    }
    if (reasons.length === 0) return;
    throw new DomainError(`Nie można usunąć grupy „${group.name}”: ${reasons.join("; ")}.`);
  }
}

/** „„A”, „B”, „C” i 2 innych” (najwyżej `MAX_LISTED_RECIPES` nazw). */
function listNames(items: readonly { name: string }[]): string {
  const listed = items.slice(0, MAX_LISTED_RECIPES).map((item) => `„${item.name}”`);
  const rest = items.length - listed.length;
  return rest > 0 ? `${listed.join(", ")} i ${formatCount(rest, OTHERS)}` : listed.join(", ");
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
