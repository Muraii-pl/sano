"use server";

import { getAdminCore } from "@sano/core/admin";
import { refresh } from "next/cache";
import { toFormError } from "@/features/forms/action-result";
import type { FormState } from "@/features/forms/form-state";

/** Zapis ustawień aplikacji. Zakres wartości sprawdza use case (zod) i domena (`AppSettings`). */
export async function updateSettingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await getAdminCore().settings.update.execute({
      productKcalTolerancePercent: String(formData.get("productKcalTolerancePercent") ?? ""),
      substituteKcalTolerancePercent: String(formData.get("substituteKcalTolerancePercent") ?? ""),
    });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Zapisano ustawienia.", at: Date.now() };
}
