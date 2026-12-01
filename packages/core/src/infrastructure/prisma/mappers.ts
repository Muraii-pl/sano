import {
  Grams,
  Nutrition,
  Product,
  Recipe,
  Servings,
  type HouseholdMeasureId,
  type IngredientSubstituteId,
  type MeasureUnitId,
  type ProductId,
  type RecipeGroupId,
  type RecipeId,
  type RecipeIngredientId,
} from "@sano/domain";
import type { Prisma } from "@sano/db";
import { sortByName } from "./sort";

/** Mapowanie rekordów Prisma ↔ obiekty domenowe. Jedyne miejsce, które zna oba modele. */

export const productInclude = {
  measures: { include: { unit: true } },
} satisfies Prisma.ProductInclude;
type ProductRecord = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export function toProduct(record: ProductRecord): Product {
  // `restore`, nie `create`: dane z bazy nie przechodzą reguł formularza (patrz Product.restore).
  return Product.restore({
    id: record.id as ProductId,
    name: record.name,
    status: record.status,
    nutritionPer100g: Nutrition.of({
      kcal: record.kcalPer100g,
      protein: record.proteinPer100g,
      fat: record.fatPer100g,
      carbs: record.carbsPer100g,
    }),
    measures: sortByName(
      record.measures.map((m) => ({
        id: m.id as HouseholdMeasureId,
        unitId: m.unitId as MeasureUnitId,
        name: m.unit.name,
        grams: Grams.of(m.grams),
      })),
      (m) => m.name,
    ),
  });
}

export const recipeInclude = {
  groups: { select: { groupId: true } },
  ingredients: { orderBy: { position: "asc" }, include: { substitutes: true } },
} satisfies Prisma.RecipeInclude;
type RecipeRecord = Prisma.RecipeGetPayload<{ include: typeof recipeInclude }>;

export function toRecipe(record: RecipeRecord): Recipe {
  // `restore`: dane z bazy bez reguł zapisu (patrz Recipe.restore).
  return Recipe.restore({
    id: record.id as RecipeId,
    name: record.name,
    status: record.status,
    // Wersja do kontroli równoległych zapisów (patrz `RecipeRepository.save`).
    version: record.updatedAt.toISOString(),
    groupIds: record.groups.map((g) => g.groupId as RecipeGroupId),
    imageUrl: record.imageUrl ?? undefined,
    prepTimeMinutes: record.prepTimeMinutes,
    totalTimeMinutes: record.totalTimeMinutes,
    baseServings: Servings.of(record.baseServings),
    steps: record.steps,
    tips: record.tips,
    ingredients: record.ingredients.map((i) => ({
      id: i.id as RecipeIngredientId,
      productId: i.productId as ProductId,
      grams: Grams.of(i.grams),
      measureId: (i.measureId ?? undefined) as HouseholdMeasureId | undefined,
      substitutes: i.substitutes.map((s) => ({
        id: s.id as IngredientSubstituteId,
        productId: s.productId as ProductId,
        grams: Grams.of(s.grams),
        measureId: (s.measureId ?? undefined) as HouseholdMeasureId | undefined,
      })),
    })),
  });
}
