import { getPrisma } from "@sano/db";
import {
  ArchiveProduct,
  DeleteProduct,
  PublishProduct,
} from "./application/catalog/change-product-status";
import { GetProduct } from "./application/catalog/get-product";
import {
  CreateMeasureUnit,
  DeleteMeasureUnit,
  ListMeasureUnits,
  RenameMeasureUnit,
} from "./application/catalog/measure-units";
import { ListProducts } from "./application/catalog/list-products";
import { CreateProduct, UpdateProduct } from "./application/catalog/save-product";
import { GetSettings, UpdateSettings } from "./application/settings/settings-use-cases";
import { GetRecipeDetails } from "./application/recipes/get-recipe-details";
import {
  CreateRecipeGroup,
  DeleteRecipeGroup,
  ListRecipeGroups,
  MoveRecipeGroup,
  RenameRecipeGroup,
} from "./application/recipes/recipe-groups";
import { ListRecipes } from "./application/recipes/list-recipes";
import { PrismaMeasureUnitRepository } from "./infrastructure/prisma/prisma-measure-unit-repository";
import { PrismaProductRepository } from "./infrastructure/prisma/prisma-product-repository";
import { PrismaSettingsRepository } from "./infrastructure/prisma/prisma-settings-repository";
import { PrismaRecipeGroupRepository } from "./infrastructure/prisma/prisma-recipe-group-repository";
import { PrismaRecipeRepository } from "./infrastructure/prisma/prisma-recipe-repository";

/**
 * Composition root: łączy use case'y z implementacjami repozytoriów.
 * Aplikacje (web, admin) używają wyłącznie tego, nie tworzą repozytoriów samodzielnie.
 */
function createCore() {
  const prisma = getPrisma();
  const recipes = new PrismaRecipeRepository(prisma);
  const groups = new PrismaRecipeGroupRepository(prisma);
  const products = new PrismaProductRepository(prisma);
  const settings = new PrismaSettingsRepository(prisma);
  const units = new PrismaMeasureUnitRepository(prisma);

  return {
    listRecipes: new ListRecipes(recipes, groups, products),
    getRecipeDetails: new GetRecipeDetails(recipes, groups, products),
    listRecipeGroups: new ListRecipeGroups(groups),
    createRecipeGroup: new CreateRecipeGroup(groups),
    renameRecipeGroup: new RenameRecipeGroup(groups),
    moveRecipeGroup: new MoveRecipeGroup(groups),
    deleteRecipeGroup: new DeleteRecipeGroup(groups),
    listProducts: new ListProducts(products),
    getProduct: new GetProduct(products, settings),
    createProduct: new CreateProduct(products, units),
    updateProduct: new UpdateProduct(products, units),
    publishProduct: new PublishProduct(products),
    archiveProduct: new ArchiveProduct(products),
    deleteProduct: new DeleteProduct(products),
    listMeasureUnits: new ListMeasureUnits(units),
    createMeasureUnit: new CreateMeasureUnit(units),
    renameMeasureUnit: new RenameMeasureUnit(units),
    deleteMeasureUnit: new DeleteMeasureUnit(units),
    getSettings: new GetSettings(settings),
    updateSettings: new UpdateSettings(settings),
  };
}

export type Core = ReturnType<typeof createCore>;

let core: Core | undefined;

/** Leniwie: połączenie z bazą powstaje dopiero przy pierwszym użyciu (nie podczas `next build`). */
export function getCore(): Core {
  core ??= createCore();
  return core;
}
