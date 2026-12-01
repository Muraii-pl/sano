import type { Repositories } from "../repositories";
import { ArchiveProduct, DeleteProduct, PublishProduct } from "./change-product-status";
import { GetProduct } from "./get-product";
import { ListProducts } from "./list-products";
import {
  CreateMeasureUnit,
  DeleteMeasureUnit,
  ListMeasureUnits,
  RenameMeasureUnit,
} from "./measure-units";
import { CreateProduct, UpdateProduct } from "./save-product";

/** Kontekst katalogu: produkty (cykl życia, miary) i słownik miar. Tylko panel admina. */
export function createCatalogModule({
  products,
  measureUnits,
  settings,
}: Pick<Repositories, "products" | "measureUnits" | "settings">) {
  return {
    products: {
      list: new ListProducts(products),
      get: new GetProduct(products, settings),
      create: new CreateProduct(products, measureUnits),
      update: new UpdateProduct(products, measureUnits),
      publish: new PublishProduct(products),
      archive: new ArchiveProduct(products),
      delete: new DeleteProduct(products),
    },
    measureUnits: {
      list: new ListMeasureUnits(measureUnits),
      create: new CreateMeasureUnit(measureUnits),
      rename: new RenameMeasureUnit(measureUnits),
      delete: new DeleteMeasureUnit(measureUnits),
    },
  };
}
