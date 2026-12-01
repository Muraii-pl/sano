"use server";

import { getAdminCore } from "@sano/core/admin";
import { refresh } from "next/cache";
import { toFormError } from "@/features/forms/action-result";
import type { FormState } from "@/features/forms/form-state";

/** Server Actions słownika grup. Reguły (unikalna nazwa, przepis zachowa inną grupę przy usuwaniu) są w use case'ach. */

export async function createRecipeGroupAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const name = String(formData.get("name") ?? "");
  try {
    await getAdminCore().recipeGroups.create.execute({ name });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: `Dodano grupę „${name.trim()}”.`, at: Date.now() };
}

export async function renameRecipeGroupAction(
  groupId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await getAdminCore().recipeGroups.rename.execute({
      groupId,
      name: String(formData.get("name") ?? ""),
    });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Zapisano nazwę.", at: Date.now() };
}

/** Bez poprzedniego stanu i FormData: `useActionState` je przekaże, ale akcja potrzebuje tylko id. */
export async function deleteRecipeGroupAction(groupId: string): Promise<FormState> {
  try {
    await getAdminCore().recipeGroups.delete.execute({ groupId });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Usunięto grupę.", at: Date.now() };
}
