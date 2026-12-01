import type { Repositories } from "../repositories";
import { ListRecipeGroups } from "./list-recipe-groups";

/**
 * Kontekst przepisów, słownik grup: sam odczyt (web i admin). Osobny plik, żeby fasada web
 * nie ładowała use case'ów zapisu grup (`recipe-groups-module.ts`).
 */
export function createRecipeGroupsReading({ recipeGroups }: Pick<Repositories, "recipeGroups">) {
  return { list: new ListRecipeGroups(recipeGroups) };
}
