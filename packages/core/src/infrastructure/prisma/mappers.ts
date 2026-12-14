import {
  DayPlan,
  Grams,
  MealTime,
  Profile,
  Nutrition,
  Product,
  Recipe,
  Servings,
  ShoppingList,
  type HouseholdMeasureId,
  type DayPlanId,
  type IngredientSubstituteId,
  type MealSlotId,
  type ProfileId,
  type MeasureUnitId,
  type ProductId,
  type RecipeGroupId,
  type RecipeId,
  type RecipeIngredient,
  type RecipeIngredientId,
  type RecipeSectionId,
  type ShoppingListId,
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
  // Składniki wszystkich części; `position` liczy się w obrębie części (`sectionId`).
  ingredients: { orderBy: { position: "asc" }, include: { substitutes: true } },
  sections: { orderBy: { position: "asc" } },
} satisfies Prisma.RecipeInclude;
type RecipeRecord = Prisma.RecipeGetPayload<{ include: typeof recipeInclude }>;
type IngredientRecord = RecipeRecord["ingredients"][number];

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
    ingredients: record.ingredients.filter((i) => i.sectionId === null).map(toIngredient),
    sections: record.sections.map((section) => ({
      id: section.id as RecipeSectionId,
      name: section.name,
      steps: section.steps,
      ingredients: record.ingredients.filter((i) => i.sectionId === section.id).map(toIngredient),
    })),
  });
}

function toIngredient(i: IngredientRecord): RecipeIngredient {
  return {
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
  };
}

/** Pora posiłku z kolumn (`timeKind`, `timeFrom`, `timeTo`; null → brak). */
function toMealTime(record: {
  timeKind: MealTime["kind"];
  timeFrom: number | null;
  timeTo: number | null;
}): MealTime {
  return MealTime.of({
    kind: record.timeKind,
    from: record.timeFrom ?? undefined,
    to: record.timeTo ?? undefined,
  });
}

/** Pora posiłku do kolumn. */
export function mealTimeColumns(time: MealTime) {
  return { timeKind: time.kind, timeFrom: time.from ?? null, timeTo: time.to ?? null };
}

export const profileInclude = {
  meals: { orderBy: { position: "asc" } },
} satisfies Prisma.ProfileInclude;
type ProfileRecord = Prisma.ProfileGetPayload<{ include: typeof profileInclude }>;

export function toProfile(record: ProfileRecord): Profile {
  // `restore`: dane z bazy bez reguł formularza (patrz Profile.restore).
  return Profile.restore({
    id: record.id as ProfileId,
    name: record.name,
    dailyKcalGoal: record.dailyKcalGoal,
    // Wersja do kontroli równoległych zapisów (patrz `ProfileRepository.save`).
    version: record.updatedAt.toISOString(),
    meals: record.meals.map((meal) => ({
      name: meal.name,
      time: toMealTime(meal),
      groupId: meal.groupId as RecipeGroupId,
    })),
  });
}

export const dayPlanInclude = {
  meals: { orderBy: { position: "asc" } },
} satisfies Prisma.DayPlanInclude;
type DayPlanRecord = Prisma.DayPlanGetPayload<{ include: typeof dayPlanInclude }>;

/** Kolumna `@db.Date` ↔ RRRR-MM-DD (północ UTC, bez przesunięć strefy). */
export function toDbDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

export function toDayPlan(record: DayPlanRecord): DayPlan {
  return DayPlan.restore({
    id: record.id as DayPlanId,
    profileId: record.profileId as ProfileId,
    date: record.date.toISOString().slice(0, 10),
    version: record.updatedAt.toISOString(),
    meals: record.meals.map((meal) => ({
      id: meal.id as MealSlotId,
      position: meal.position,
      name: meal.name,
      time: toMealTime(meal),
      groupId: (meal.groupId ?? undefined) as RecipeGroupId | undefined,
      recipeId: (meal.recipeId ?? undefined) as RecipeId | undefined,
      state: meal.state,
    })),
  });
}

export const shoppingListInclude = {
  servings: true,
  checked: true,
  sharedWith: true,
} satisfies Prisma.ShoppingListInclude;
type ShoppingListRecord = Prisma.ShoppingListGetPayload<{ include: typeof shoppingListInclude }>;

export function toShoppingList(record: ShoppingListRecord): ShoppingList {
  return ShoppingList.restore({
    id: record.id as ShoppingListId,
    ownerId: record.profileId as ProfileId,
    dates: record.dates.map((date) => date.toISOString().slice(0, 10)),
    servings: new Map(record.servings.map((s) => [s.recipeId as RecipeId, s.servings] as const)),
    checked: new Set(record.checked.map((c) => c.productId as ProductId)),
    sharedWith: new Set(record.sharedWith.map((s) => s.profileId as ProfileId)),
    version: record.updatedAt.toISOString(),
  });
}

/** Wiersze dzieci listy (porcje, odhaczenia, udostępnienia) do `createMany`. */
export function shoppingListChildren(list: ShoppingList) {
  return {
    servings: [...list.servings].map(([recipeId, servings]) => ({
      listId: list.id,
      recipeId,
      servings,
    })),
    checked: [...list.checked].map((productId) => ({ listId: list.id, productId })),
    sharedWith: [...list.sharedWith].map((profileId) => ({ listId: list.id, profileId })),
  };
}
