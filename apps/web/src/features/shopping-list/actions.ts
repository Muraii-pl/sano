"use server";

import { NotFoundError, ZodError } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import type { FormState } from "@sano/ui";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { toFormError } from "@/features/forms/action-result";
import { PROFILE_COOKIE } from "@/features/profile/current-profile";

/**
 * Server Actions listy zakupów. To publiczne endpointy HTTP: profil, który działa, zawsze
 * z ciasteczka (po dodaniu logowania: z sesji), nigdy z pól formularza. Formularz podaje tylko,
 * czego dotyczy zmiana (lista, przepis, produkt). Uprawnienia sprawdza domena.
 */

async function actor(): Promise<string> {
  const profileId = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (!profileId) redirect("/");
  return profileId;
}

const error = (message: string): FormState => ({
  status: "error",
  error: message,
  fieldErrors: {},
  at: Date.now(),
});

/** Uruchamia zmianę jako profil z ciasteczka; po sukcesie odświeża stronę. */
async function run(change: (profileId: string) => Promise<void>): Promise<FormState> {
  const profileId = await actor();
  let failure: FormState | "choose-profile" | undefined;
  try {
    await change(profileId);
  } catch (caught) {
    failure = shoppingError(caught);
  }
  if (failure === "choose-profile") redirect("/");
  if (failure) return failure;
  refresh();
  return { status: "saved", message: "", at: Date.now() };
}

function shoppingError(caught: unknown): FormState | "choose-profile" {
  if (caught instanceof NotFoundError && caught.resource === "Profil") return "choose-profile";
  if (caught instanceof ZodError && caught.issues.some((i) => i.path[0] === "profileId")) {
    return "choose-profile";
  }
  if (caught instanceof NotFoundError && caught.resource === "Lista zakupów") {
    return error("Tej listy już nie ma albo nie jest Ci udostępniona. Odśwież stronę.");
  }
  // Pola ukryte (lista, przepis, produkt): bez odpowiednika na ekranie, komunikat ogólny.
  if (
    caught instanceof ZodError &&
    caught.issues.some((i) =>
      ["listId", "recipeId", "productId", "checked", "selected"].includes(String(i.path[0])),
    )
  ) {
    return error("Nie udało się zapisać zmiany. Odśwież stronę.");
  }
  return toFormError(caught);
}

const text = (formData: FormData, name: string) => String(formData.get(name) ?? "");

/** Identyfikator karty (`OriginField`): ta karta pomija własny sygnał SSE. */
const originOf = (formData: FormData) => text(formData, "origin") || undefined;

function daysFields(formData: FormData) {
  return {
    selected: text(formData, "selected"),
    option: text(formData, "option"),
    dates: formData.getAll("dates").map(String),
  };
}

/** Nowa lista; `replace` (z potwierdzeniem w formularzu) zastępuje bieżącą. */
export async function createShoppingListAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return run((profileId) =>
    getWebCore().shopping.create.execute({
      profileId,
      origin: originOf(formData),
      ...daysFields(formData),
      replace: formData.get("replace") === "true",
    }),
  );
}

export async function changeShoppingDaysAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return run((profileId) =>
    getWebCore().shopping.changeDays.execute({
      profileId,
      origin: originOf(formData),
      listId: text(formData, "listId"),
      ...daysFields(formData),
    }),
  );
}

/** Porcje przepisu: przycisk −/+ wysyła wartość docelową, „Przywróć” wraca do planu. */
export async function setShoppingServingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ids = {
    listId: text(formData, "listId"),
    recipeId: text(formData, "recipeId"),
    origin: originOf(formData),
  };
  return run((profileId) =>
    formData.get("reset") === "true"
      ? getWebCore().shopping.resetServings.execute({ profileId, ...ids })
      : getWebCore().shopping.setServings.execute({
          profileId,
          ...ids,
          servings: text(formData, "servings"),
        }),
  );
}

/** Odhaczenie produktu: przycisk wysyła stan docelowy (dwuklik niczego nie psuje). */
export async function setShoppingCheckedAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return run((profileId) =>
    getWebCore().shopping.setChecked.execute({
      profileId,
      origin: originOf(formData),
      listId: text(formData, "listId"),
      productId: text(formData, "productId"),
      checked: formData.get("checked") === "true",
    }),
  );
}

export async function clearShoppingCheckedAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return run((profileId) =>
    getWebCore().shopping.clearChecked.execute({
      profileId,
      origin: originOf(formData),
      listId: text(formData, "listId"),
    }),
  );
}

export async function shareShoppingListAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return run((profileId) =>
    getWebCore().shopping.share.execute({
      profileId,
      origin: originOf(formData),
      listId: text(formData, "listId"),
      profileIds: formData.getAll("profileIds").map(String),
    }),
  );
}

export async function deleteShoppingListAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  return run((profileId) =>
    getWebCore().shopping.delete.execute({
      profileId,
      origin: originOf(formData),
      listId: text(formData, "listId"),
    }),
  );
}
