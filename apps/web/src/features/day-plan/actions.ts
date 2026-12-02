"use server";

import { NotFoundError, ZodError } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import type { FormState } from "@sano/ui";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { toFormError } from "@/features/forms/action-result";
import { PROFILE_COOKIE } from "@/features/profile/current-profile";
import { DAY_COOKIE } from "./selected-day";

/**
 * Server Actions planu dnia. To publiczne endpointy HTTP: profil z ciasteczka, a formularz odsyła
 * kontekst z ekranu (`PlanContext`: profil, dzień, wersja szablonu), żeby zmiana nie trafiła do
 * innego profilu ani dnia niż widoczny. Walidacja (pozycja, przepis opublikowany,
 * stan posiłku, zgodność dnia i szablonu) w use case'ach i domenie.
 */

type PlanContextInput = { profileId: string; date: string; profileVersion: string };

/** Kontekst z formularza, ale tylko jeśli profil zgadza się z ciasteczkiem. */
async function planContext(formData: FormData): Promise<PlanContextInput | FormState> {
  const cookieProfileId = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (!cookieProfileId) redirect("/");
  const profileId = String(formData.get("profileId") ?? "");
  if (profileId !== cookieProfileId) {
    return {
      status: "error",
      error: "W innej karcie wybrano inny profil. Odśwież stronę.",
      fieldErrors: {},
      at: Date.now(),
    };
  }
  return {
    profileId,
    date: String(formData.get("date") ?? ""),
    profileVersion: String(formData.get("profileVersion") ?? ""),
  };
}

function isFormState(value: PlanContextInput | FormState): value is FormState {
  return "status" in value;
}

/**
 * Błąd akcji planu → stan formularza. Brak profilu (usunięty, zepsute ciasteczko) to nie błąd
 * pola, tylko powrót do wyboru profilu; brak przepisu to komunikat przy przycisku.
 */
function planActionError(error: unknown): FormState | "choose-profile" {
  if (error instanceof NotFoundError && error.resource === "Profil") return "choose-profile";
  if (error instanceof ZodError && error.issues.some((i) => i.path[0] === "profileId")) {
    return "choose-profile";
  }
  // Pola bez odpowiednika na ekranie (ukryte albo wartość przycisku): komunikat ogólny, nie przy polu.
  if (
    error instanceof ZodError &&
    error.issues.some((i) => ["state", "from", "position", "date"].includes(String(i.path[0])))
  ) {
    return {
      status: "error",
      error: "Nie udało się zapisać zmiany. Odśwież stronę.",
      fieldErrors: {},
      at: Date.now(),
    };
  }
  if (error instanceof NotFoundError && error.resource === "Przepis") {
    return {
      status: "error",
      error: "Tego przepisu już nie ma. Odśwież listę.",
      fieldErrors: {},
      at: Date.now(),
    };
  }
  return toFormError(error);
}

/**
 * Stan posiłku z przycisków Zjedzony / Pomiń. Przycisk wysyła stan docelowy (cofnięcie to
 * `PLANNED`), nie „przełącz”, więc dwuklik niczego nie psuje. Reguły (Zjedzony tylko z przepisem,
 * dziś i wstecz) w domenie.
 */
export async function changeMealStateAction(
  position: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await planContext(formData);
  if (isFormState(context)) return context;
  let failure: FormState | "choose-profile" | undefined;
  try {
    await getWebCore().day.changeState.execute({
      ...context,
      position,
      state: String(formData.get("state") ?? ""),
      from: String(formData.get("from") ?? ""),
    });
  } catch (error) {
    failure = planActionError(error);
  }
  if (failure === "choose-profile") redirect("/");
  if (failure) return failure;
  refresh();
  return { status: "saved", message: "", at: Date.now() };
}

/** Wybór przepisu dla posiłku (ekran `/posilek/N`); po zapisie powrót do planu dnia. */
export async function chooseRecipeAction(
  position: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await planContext(formData);
  if (isFormState(context)) return context;
  let failure: FormState | "choose-profile" | undefined;
  try {
    await getWebCore().day.chooseRecipe.execute({
      ...context,
      position,
      recipeId: String(formData.get("recipeId") ?? ""),
    });
  } catch (error) {
    failure = planActionError(error);
  }
  if (failure === "choose-profile") redirect("/");
  if (failure) return failure;
  redirect("/");
}

/**
 * Wybór dnia z paska tygodnia albo kalendarza (dowolna data w zakresie planu). Zapamiętujemy też
 * dzień wyboru: następnego dnia aplikacja wraca do „dziś” (`day.resolve`). Wybór „dziś” po prostu
 * usuwa ciasteczko. Poprawność daty sprawdza core przy odczycie.
 */
export async function selectDayAction(formData: FormData): Promise<void> {
  const date = String(formData.get("date") ?? "").slice(0, 10);
  const { today } = getWebCore().day.resolve.execute();
  const store = await cookies();
  if (date === today) store.delete(DAY_COOKIE);
  else store.set(DAY_COOKIE, `${date}@${today}`, { httpOnly: true, sameSite: "lax", path: "/" });
  refresh();
}
