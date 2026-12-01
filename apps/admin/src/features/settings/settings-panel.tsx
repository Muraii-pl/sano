import { MIN_KCAL_DIFFERENCE, MIN_SUBSTITUTE_KCAL_DIFFERENCE } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { connection } from "next/server";
import { SettingsForm } from "./settings-form";

/** Ustawienia z bazy (brakujące = domyślne z domeny). Czytane przy każdym żądaniu. */
export async function SettingsPanel() {
  await connection();
  const settings = await getAdminCore().settings.get.execute();
  return (
    <SettingsForm
      settings={settings}
      minKcalDifference={MIN_KCAL_DIFFERENCE}
      minSubstituteKcalDifference={MIN_SUBSTITUTE_KCAL_DIFFERENCE}
    />
  );
}
