import type {
  Recipe,
  RecipeGroup,
  RecipeGroupId,
  RecipeGroupRepository,
  RecipeId,
  RecipeRepository,
} from "@sano/domain";
import type { PrismaClient } from "@sano/db";
import { recipeInclude, toRecipe } from "./mappers";

export class PrismaRecipeRepository implements RecipeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: RecipeId): Promise<Recipe | null> {
    const record = await this.prisma.recipe.findUnique({ where: { id }, include: recipeInclude });
    return record ? toRecipe(record) : null;
  }

  async findAll(filter: { groupId?: RecipeGroupId } = {}): Promise<Recipe[]> {
    const records = await this.prisma.recipe.findMany({
      where: { groupId: filter.groupId },
      include: recipeInclude,
      orderBy: { name: "asc" },
    });
    return records.map(toRecipe);
  }
}

export class PrismaRecipeGroupRepository implements RecipeGroupRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<RecipeGroup[]> {
    const records = await this.prisma.recipeGroup.findMany({ orderBy: { name: "asc" } });
    return records.map((g) => ({ id: g.id as RecipeGroupId, name: g.name }));
  }
}
