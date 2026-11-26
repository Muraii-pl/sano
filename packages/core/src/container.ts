import { getPrisma } from "@sano/db";
import { GetRecipeDetails } from "./application/recipes/get-recipe-details";
import { ListRecipeGroups } from "./application/recipes/list-recipe-groups";
import { ListRecipes } from "./application/recipes/list-recipes";
import { PrismaProductRepository } from "./infrastructure/prisma/prisma-product-repository";
import {
  PrismaRecipeGroupRepository,
  PrismaRecipeRepository,
} from "./infrastructure/prisma/prisma-recipe-repository";

/**
 * Composition root: łączy use case'y z implementacjami repozytoriów.
 * Aplikacje (web, admin) używają wyłącznie tego, nie tworzą repozytoriów samodzielnie.
 */
function createCore() {
  const prisma = getPrisma();
  const recipes = new PrismaRecipeRepository(prisma);
  const groups = new PrismaRecipeGroupRepository(prisma);
  const products = new PrismaProductRepository(prisma);

  return {
    listRecipes: new ListRecipes(recipes, groups, products),
    getRecipeDetails: new GetRecipeDetails(recipes, groups, products),
    listRecipeGroups: new ListRecipeGroups(groups),
  };
}

export type Core = ReturnType<typeof createCore>;

let core: Core | undefined;

/** Leniwie: połączenie z bazą powstaje dopiero przy pierwszym użyciu (nie podczas `next build`). */
export function getCore(): Core {
  core ??= createCore();
  return core;
}
