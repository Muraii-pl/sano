"use server";

import { getAdminCore } from "@sano/core/admin";
import { refresh } from "next/cache";
import { toFormError } from "@/features/forms/action-result";
import type { FormState } from "@/features/forms/form-state";

/** Server Actions słownika miar. Reguły (unikalna nazwa, usuwanie tylko nieużywanej) są w use case'ach. */

export async function createMeasureUnitAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const name = String(formData.get("name") ?? "");
  try {
    await getAdminCore().catalog.measureUnits.create.execute({ name });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: `Dodano miarę „${name.trim()}”.`, at: Date.now() };
}

export async function renameMeasureUnitAction(
  unitId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await getAdminCore().catalog.measureUnits.rename.execute({
      unitId,
      name: String(formData.get("name") ?? ""),
    });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Zapisano nazwę.", at: Date.now() };
}

/** Bez poprzedniego stanu i FormData: `useActionState` je przekaże, ale akcja potrzebuje tylko id. */
export async function deleteMeasureUnitAction(unitId: string): Promise<FormState> {
  try {
    await getAdminCore().catalog.measureUnits.delete.execute({ unitId });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Usunięto miarę.", at: Date.now() };
}
