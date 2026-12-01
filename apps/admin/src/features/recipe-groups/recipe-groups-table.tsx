import { RECIPE_GROUP_NAME_MAX_LENGTH } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { connection } from "next/server";
import { RecipeGroupsEditor } from "./recipe-groups-editor";

/** Słownik grup: dodawanie i lista po nazwie z liczbą przepisów. Czytany przy każdym żądaniu. */
export async function RecipeGroupsTable() {
  await connection();
  const groups = await getAdminCore().recipeGroups.list.execute();
  return <RecipeGroupsEditor groups={groups} maxLength={RECIPE_GROUP_NAME_MAX_LENGTH} />;
}
