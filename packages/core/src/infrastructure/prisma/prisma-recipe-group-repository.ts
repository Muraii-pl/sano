import {
  DomainError,
  RecipeGroup,
  sortRecipeGroups,
  type RecipeGroupId,
  type RecipeGroupRepository,
} from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError, NotFoundError } from "../../application/errors";

export class PrismaRecipeGroupRepository implements RecipeGroupRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<RecipeGroup[]> {
    const records = await this.prisma.recipeGroup.findMany();
    return sortRecipeGroups(records.map(toGroup));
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
    const data = { name: group.name, position: group.position };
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

  async saveOrder(groups: readonly RecipeGroup[]): Promise<void> {
    await this.prisma.$transaction(
      groups.map((g) =>
        this.prisma.recipeGroup.updateMany({ where: { id: g.id }, data: { position: g.position } }),
      ),
    );
  }

  async delete(id: RecipeGroupId): Promise<void> {
    // Use case sprawdza przepisy wcześniej; to łapie wyścig (przepis trafił do grupy w międzyczasie,
    // `onDelete: Restrict`) i podwójne usunięcie.
    const { count } = await this.prisma.recipeGroup
      .deleteMany({ where: { id } })
      .catch((error: unknown) => {
        if (isPrismaError(error, "P2003")) {
          throw new DomainError("Nie można usunąć grupy: są w niej przepisy. Odśwież stronę.");
        }
        throw error;
      });
    if (count === 0) throw new NotFoundError("Grupa", id);
  }

  async countRecipes(ids: readonly RecipeGroupId[]): Promise<Map<RecipeGroupId, number>> {
    if (ids.length === 0) return new Map();
    const groups = await this.prisma.recipe.groupBy({
      by: ["groupId"],
      where: { groupId: { in: [...ids] } },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.groupId as RecipeGroupId, g._count._all]));
  }
}

function toGroup(record: { id: string; name: string; position: number }): RecipeGroup {
  return RecipeGroup.restore({
    id: record.id as RecipeGroupId,
    name: record.name,
    position: record.position,
  });
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
