import { getCore, RECIPE_GROUP_NAME_MAX_LENGTH } from "@sano/core";
import { connection } from "next/server";
import { RecipeGroupsEditor } from "./recipe-groups-editor";

/** Słownik grup: dodawanie, kolejność, lista z liczbą przepisów. Czytany przy każdym żądaniu. */
export async function RecipeGroupsTable() {
  await connection();
  const groups = await getCore().listRecipeGroups.execute();
  return <RecipeGroupsEditor groups={groups} maxLength={RECIPE_GROUP_NAME_MAX_LENGTH} />;
}
