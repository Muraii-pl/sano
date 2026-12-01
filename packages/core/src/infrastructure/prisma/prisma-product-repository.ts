import {
  DomainError,
  type Product,
  type ProductFilter,
  type ProductId,
  type ProductRepository,
  type ProductStatus,
  type ProductUsage,
  type RecipeId,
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

  async save(product: Product, expectedStatus?: ProductStatus): Promise<void> {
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
      const write = expectedStatus
        ? tx.product.updateMany({ where: { id: product.id, status: expectedStatus }, data })
        : tx.product.create({ data: { id: product.id, ...data } }).then(() => ({ count: 1 }));
      const { count } = await write.catch((error: unknown) => {
        // Wyścig z innym zapisem o tej samej nazwie (use case sprawdza ją wcześniej).
        if (isPrismaError(error, "P2002")) {
          throw new ConflictError(`Produkt „${product.name}” już istnieje`, "name");
        }
        throw error;
      });
      if (count === 0) throw changedMeanwhile();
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

  async changeStatus(id: ProductId, from: ProductStatus, to: ProductStatus): Promise<void> {
    const { count } = await this.prisma.product.updateMany({
      where: { id, status: from },
      data: { status: to },
    });
    if (count === 0) throw changedMeanwhile();
  }

  async delete(id: ProductId, expectedStatus: ProductStatus): Promise<void> {
    // Miary usuwa kaskada. Produkt użyty w przepisie blokuje `onDelete: Restrict`.
    const { count } = await this.prisma.product
      .deleteMany({ where: { id, status: expectedStatus } })
      .catch((error: unknown) => {
        if (isPrismaError(error, "P2003")) {
          throw new DomainError("Nie można usunąć produktu: występuje w przepisie");
        }
        throw error;
      });
    if (count === 0) throw changedMeanwhile();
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
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function changedMeanwhile(): ConflictError {
  return new ConflictError(
    "Produkt zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.",
  );
}

/** Liczba różnych przepisów na produkt: produkt użyty jako składnik i zamiennik w jednym przepisie liczy się raz. */
function countDistinctRecipes(pairs: readonly (readonly [string, string])[]): Map<string, number> {
  const recipesByKey = new Map<string, Set<string>>();
  for (const [key, recipeId] of pairs) {
    const recipes = recipesByKey.get(key) ?? new Set<string>();
    recipes.add(recipeId);
    recipesByKey.set(key, recipes);
  }
  return new Map([...recipesByKey].map(([key, recipes]) => [key, recipes.size]));
}
