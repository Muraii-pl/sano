import {
  RecipeGroup,
  type RecipeGroupId,
  type RecipeGroupRepository,
  type RecipeId,
} from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError, NotFoundError } from "../../application/errors";
import { sortByName } from "./sort";

export class PrismaRecipeGroupRepository implements RecipeGroupRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<RecipeGroup[]> {
    const records = await this.prisma.recipeGroup.findMany();
    return sortByName(records.map(toGroup), (g) => g.name);
  }

  async findById(id: RecipeGroupId): Promise<RecipeGroup | null> {
    const record = await this.prisma.recipeGroup.findUnique({ where: { id } });
    return record ? toGroup(record) : null;
  }

  async isNameTaken(name: string, exceptId?: RecipeGroupId): Promise<boolean> {
    const count = await this.prisma.recipeGroup.count({
      where: {
        name: { equals: name.trim(), mode: "insensitive" },
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
    return count > 0;
  }

  async save(group: RecipeGroup): Promise<void> {
    const data = { name: group.name };
    try {
      await this.prisma.recipeGroup.upsert({
        where: { id: group.id },
        create: { id: group.id, ...data },
        update: data,
      });
    } catch (error) {
      // Wyścig z innym zapisem o tej samej nazwie (use case sprawdza ją wcześniej).
      if (isPrismaError(error, "P2002")) {
        throw new ConflictError(`Grupa „${group.name}” już istnieje`, "name");
      }
      throw error;
    }
  }

  async deleteKeepingRecipesGrouped(id: RecipeGroupId): Promise<{ id: RecipeId; name: string }[]> {
    return this.prisma.$transaction(async (tx) => {
      // Blokada przepisów z tej grupy (stała kolejność, bez zakleszczeń). Równoległe usunięcie
      // innej grupy tych samych przepisów czeka, a potem widzi już stan po tym usunięciu.
      await tx.$queryRaw`
        SELECT r."id" FROM "Recipe" r
        JOIN "RecipeGroupMember" m ON m."recipeId" = r."id"
        WHERE m."groupId" = ${id}::uuid
        ORDER BY r."id"
        FOR UPDATE OF r`;
      // Przepisy, dla których to jedyna grupa (każde przypisanie wskazuje tę grupę).
      const orphans = await tx.recipe.findMany({
        where: {
          AND: [{ groups: { some: { groupId: id } } }, { groups: { every: { groupId: id } } }],
        },
        select: { id: true, name: true },
      });
      if (orphans.length > 0) {
        return sortByName(orphans, (r) => r.name).map((r) => ({
          id: r.id as RecipeId,
          name: r.name,
        }));
      }
      // Przypisania usuwa kaskada (`RecipeGroupMember`).
      const { count } = await tx.recipeGroup.deleteMany({ where: { id } });
      if (count === 0) throw new NotFoundError("Grupa", id);
      return [];
    });
  }

  async countRecipes(ids: readonly RecipeGroupId[]): Promise<Map<RecipeGroupId, number>> {
    if (ids.length === 0) return new Map();
    const groups = await this.prisma.recipeGroupMember.groupBy({
      by: ["groupId"],
      where: { groupId: { in: [...ids] } },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.groupId as RecipeGroupId, g._count._all]));
  }
}

function toGroup(record: { id: string; name: string }): RecipeGroup {
  return RecipeGroup.restore({ id: record.id as RecipeGroupId, name: record.name });
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
