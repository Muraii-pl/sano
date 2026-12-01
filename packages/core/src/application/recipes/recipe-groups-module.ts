import type { Repositories } from "../repositories";
import { CreateRecipeGroup, DeleteRecipeGroup, RenameRecipeGroup } from "./recipe-groups";
import { createRecipeGroupsReading } from "./recipe-groups-reading-module";

/** Kontekst przepisów, słownik grup: odczyt i zarządzanie (admin). */
export function createRecipeGroups({ recipeGroups }: Pick<Repositories, "recipeGroups">) {
  return {
    ...createRecipeGroupsReading({ recipeGroups }),
    create: new CreateRecipeGroup(recipeGroups),
    rename: new RenameRecipeGroup(recipeGroups),
    delete: new DeleteRecipeGroup(recipeGroups),
  };
}
