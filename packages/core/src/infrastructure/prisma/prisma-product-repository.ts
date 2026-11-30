import type {
  HouseholdMeasureId,
  Product,
  ProductFilter,
  ProductId,
  ProductRepository,
  ProductUsage,
  RecipeId,
} from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError } from "../../application/errors";
import { productInclude, toProduct } from "./mappers";
import { sortByName } from "./sort";

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByIds(ids: readonly ProductId[]): Promise<Product[]> {
    if (ids.length === 0) return [];
    const records = await this.prisma.product.findMany({
      where: { id: { in: [...ids] } },
      include: productInclude,
    });
    return records.map(toProduct);
  }

  async findById(id: ProductId): Promise<Product | null> {
    const record = await this.prisma.product.findUnique({ where: { id }, include: productInclude });
    return record ? toProduct(record) : null;
  }

  async findAll(filter: ProductFilter = {}): Promise<Product[]> {
    const query = filter.query?.trim();
    const records = await this.prisma.product.findMany({
      where: {
        status: filter.status,
        name: query ? { contains: query, mode: "insensitive" } : undefined,
      },
      include: productInclude,
    });
    return sortByName(records.map(toProduct), (p) => p.name);
  }

  async isNameTaken(name: string, exceptId?: ProductId): Promise<boolean> {
    const count = await this.prisma.product.count({
      where: {
        name: { equals: name.trim(), mode: "insensitive" },
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
    return count > 0;
  }

  async save(product: Product): Promise<void> {
    const data = {
      name: product.name,
      status: product.status,
      kcalPer100g: product.nutritionPer100g.kcal,
      proteinPer100g: product.nutritionPer100g.protein,
      fatPer100g: product.nutritionPer100g.fat,
      carbsPer100g: product.nutritionPer100g.carbs,
    };
    const measureIds = product.measures.map((m) => m.id);
    await this.prisma.$transaction(async (tx) => {
      await tx.product
        .upsert({ where: { id: product.id }, create: { id: product.id, ...data }, update: data })
        .catch((error: unknown) => {
          // Wyścig z innym zapisem o tej samej nazwie (use case sprawdza ją wcześniej).
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            throw new ConflictError(`Produkt „${product.name}” już istnieje`, "name");
          }
          throw error;
        });
      // Usunięte miary: przepisy dostają measureId = null (onDelete: SetNull) i pokazują same gramy.
      await tx.householdMeasure.deleteMany({
        where: { productId: product.id, id: { notIn: measureIds } },
      });
      // Pozostałe po id (nie „usuń wszystko i wstaw”), żeby przepisy nie straciły powiązania z miarą.
      for (const measure of product.measures) {
        const fields = { unitId: measure.unitId, grams: measure.grams.value };
        await tx.householdMeasure.upsert({
          where: { id: measure.id },
          create: { id: measure.id, productId: product.id, ...fields },
          update: fields,
        });
      }
    });
  }

  async delete(id: ProductId): Promise<void> {
    // Miary usuwa kaskada. Produkt użyty w przepisie blokuje `onDelete: Restrict` (szkic nie powinien być użyty).
    await this.prisma.product.delete({ where: { id } });
  }

  async usages(id: ProductId): Promise<ProductUsage[]> {
    const recipes = await this.prisma.recipe.findMany({
      where: {
        ingredients: {
          some: { OR: [{ productId: id }, { substitutes: { some: { productId: id } } }] },
        },
      },
      select: {
        id: true,
        name: true,
        ingredients: { select: { productId: true, substitutes: { select: { productId: true } } } },
      },
    });
    return sortByName(recipes, (r) => r.name).map((recipe) => ({
      recipeId: recipe.id as RecipeId,
      recipeName: recipe.name,
      asIngredient: recipe.ingredients.some((i) => i.productId === id),
      asSubstitute: recipe.ingredients.some((i) => i.substitutes.some((s) => s.productId === id)),
    }));
  }

  async countUsages(ids: readonly ProductId[]): Promise<Map<ProductId, number>> {
    if (ids.length === 0) return new Map();
    const [ingredients, substitutes] = await Promise.all([
      this.prisma.recipeIngredient.findMany({
        where: { productId: { in: [...ids] } },
        select: { productId: true, recipeId: true },
      }),
      this.prisma.ingredientSubstitute.findMany({
        where: { productId: { in: [...ids] } },
        select: { productId: true, recipeIngredient: { select: { recipeId: true } } },
      }),
    ]);
    return countDistinctRecipes([
      ...ingredients.map((i) => [i.productId, i.recipeId] as const),
      ...substitutes.map((s) => [s.productId, s.recipeIngredient.recipeId] as const),
    ]) as Map<ProductId, number>;
  }

  async countMeasureUsages(id: ProductId): Promise<Map<HouseholdMeasureId, number>> {
    const [ingredients, substitutes] = await Promise.all([
      this.prisma.recipeIngredient.findMany({
        where: { measure: { productId: id } },
        select: { measureId: true, recipeId: true },
      }),
      this.prisma.ingredientSubstitute.findMany({
        where: { measure: { productId: id } },
        select: { measureId: true, recipeIngredient: { select: { recipeId: true } } },
      }),
    ]);
    return countDistinctRecipes([
      ...ingredients.map((i) => [i.measureId!, i.recipeId] as const),
      ...substitutes.map((s) => [s.measureId!, s.recipeIngredient.recipeId] as const),
    ]) as Map<HouseholdMeasureId, number>;
  }
}

/** Liczba różnych przepisów na klucz: produkt użyty jako składnik i zamiennik w jednym przepisie liczy się raz. */
function countDistinctRecipes(pairs: readonly (readonly [string, string])[]): Map<string, number> {
  const recipesByKey = new Map<string, Set<string>>();
  for (const [key, recipeId] of pairs) {
    const recipes = recipesByKey.get(key) ?? new Set<string>();
    recipes.add(recipeId);
    recipesByKey.set(key, recipes);
  }
  return new Map([...recipesByKey].map(([key, recipes]) => [key, recipes.size]));
}
