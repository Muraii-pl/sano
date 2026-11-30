"use server";

import { getCore } from "@sano/core";
import { refresh } from "next/cache";
import { toFormError } from "@/features/forms/action-result";
import type { FormState } from "@/features/forms/form-state";

/** Zapis ustawień aplikacji. Zakres wartości sprawdza use case (zod) i domena (`AppSettings`). */
export async function updateSettingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await getCore().updateSettings.execute({
      productKcalTolerancePercent: String(formData.get("productKcalTolerancePercent") ?? ""),
    });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Zapisano ustawienia.", at: Date.now() };
}
