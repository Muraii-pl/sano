"use server";

import { NotFoundError, ValidationError, ZodError, type ProfileDetailsInput } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import type { FormState } from "@sano/ui";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { toFormError } from "@/features/forms/action-result";
import { PROFILE_COOKIE, PROFILE_COOKIE_MAX_AGE } from "./current-profile";

/**
 * Server Actions profili. To publiczne endpointy HTTP (bez logowania, tylko w VPN, ADR 005),
 * więc walidacja jest w use case'ach, a tutaj tylko FormData → wejście, ciasteczko i błąd → stan.
 */

async function rememberProfile(profileId: string): Promise<void> {
  (await cookies()).set(PROFILE_COOKIE, profileId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: PROFILE_COOKIE_MAX_AGE,
    // Bez `secure`: aplikacja działa w VPN po HTTP (HTTPS dojdzie z reverse proxy, ADR 002).
  });
}

/** Wybór istniejącego profilu (ekran wyboru). Zły albo usunięty profil: powrót do wyboru. */
export async function selectProfileAction(formData: FormData): Promise<void> {
  const profileId = String(formData.get("profileId") ?? "");
  let exists = true;
  try {
    // Sprawdzamy, że profil istnieje, zanim trafi do ciasteczka.
    await getWebCore().profiles.get.execute({ profileId });
  } catch (error) {
    if (!(error instanceof NotFoundError || error instanceof ZodError)) throw error;
    exists = false;
  }
  if (exists) await rememberProfile(profileId);
  // Poza try: `redirect` rzuca wyjątek sterujący, którego nie wolno złapać.
  redirect("/");
}

/** Powrót do wyboru profilu (ciasteczko usunięte, dane profilu zostają). */
export async function forgetProfileAction(): Promise<void> {
  (await cookies()).delete(PROFILE_COOKIE);
  redirect("/");
}

export async function createProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  let id: string;
  try {
    ({ id } = await getWebCore().profiles.create.execute(readProfileForm(formData)));
  } catch (error) {
    return toFormError(error);
  }
  await rememberProfile(id);
  // Poza try: `redirect` rzuca wyjątek sterujący, którego nie wolno złapać.
  redirect("/");
}

/**
 * Zapis profilu z ekranu `/profil`. `profileId` z `.bind` przychodzi od klienta, więc zapisujemy
 * tylko profil wybrany w tej przeglądarce (ciasteczko), jak akcje planu dnia.
 */
export async function updateProfileAction(
  profileId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if ((await cookies()).get(PROFILE_COOKIE)?.value !== profileId) {
    return {
      status: "error",
      error: "W innej karcie wybrano inny profil. Odśwież stronę.",
      fieldErrors: {},
      at: Date.now(),
    };
  }
  try {
    await getWebCore().profiles.update.execute({
      profileId,
      version: String(formData.get("version") ?? ""),
      ...readProfileForm(formData),
    });
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  return { status: "saved", message: "Zapisano profil.", at: Date.now() };
}

/** Pola proste jako tekst; posiłki szablonu (lista z warunkowymi polami) jako JSON w ukrytym polu. */
function readProfileForm(formData: FormData): ProfileDetailsInput {
  return {
    name: String(formData.get("name") ?? ""),
    dailyKcalGoal: String(formData.get("dailyKcalGoal") ?? ""),
    meals: parseMeals(formData.get("meals")),
  };
}

function parseMeals(raw: FormDataEntryValue | null): ProfileDetailsInput["meals"] {
  try {
    if (raw === null) throw new Error("brak pola");
    return JSON.parse(String(raw)) as ProfileDetailsInput["meals"];
  } catch {
    throw new ValidationError({
      meals: "Nie udało się odczytać posiłków. Odśwież stronę i spróbuj ponownie.",
    });
  }
}
