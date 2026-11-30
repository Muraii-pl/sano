import { getCore, MIN_KCAL_DIFFERENCE } from "@sano/core";
import { connection } from "next/server";
import { SettingsForm } from "./settings-form";

/** Ustawienia z bazy (brakujące = domyślne z domeny). Czytane przy każdym żądaniu. */
export async function SettingsPanel() {
  await connection();
  const settings = await getCore().getSettings.execute();
  return <SettingsForm settings={settings} minKcalDifference={MIN_KCAL_DIFFERENCE} />;
}
