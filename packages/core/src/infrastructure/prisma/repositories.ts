import type { PrismaClient } from "@sano/db";
import type { Repositories } from "../../application/repositories";
import { PrismaDayPlanRepository } from "./prisma-day-plan-repository";
import { PrismaMeasureUnitRepository } from "./prisma-measure-unit-repository";
import { PrismaProductRepository } from "./prisma-product-repository";
import { PrismaProfileRepository } from "./prisma-profile-repository";
import { PrismaRecipeGroupRepository } from "./prisma-recipe-group-repository";
import { PrismaRecipeRepository } from "./prisma-recipe-repository";
import { PrismaSettingsRepository } from "./prisma-settings-repository";
import { PrismaShoppingListRepository } from "./prisma-shopping-list-repository";

/** Implementacje portów na Prisma. Jedyne miejsce, które łączy porty z konkretnymi klasami. */
export function createPrismaRepositories(prisma: PrismaClient): Repositories {
  return {
    products: new PrismaProductRepository(prisma),
    measureUnits: new PrismaMeasureUnitRepository(prisma),
    recipes: new PrismaRecipeRepository(prisma),
    recipeGroups: new PrismaRecipeGroupRepository(prisma),
    settings: new PrismaSettingsRepository(prisma),
    profiles: new PrismaProfileRepository(prisma),
    dayPlans: new PrismaDayPlanRepository(prisma),
    shoppingLists: new PrismaShoppingListRepository(prisma),
  };
}
