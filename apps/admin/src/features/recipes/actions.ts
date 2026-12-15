"use server";

import { type FormState } from "@sano/ui";
import { ValidationError, type RecipeDetailsInput, type RecipeFormDto } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { toFormError } from "@/features/forms/action-result";

/**
 * Server Actions przepisów. To publiczne endpointy HTTP (admin bez logowania, tylko w VPN),
 * więc walidacja i reguły są w use case'ach, a tutaj tylko FormData → wejście i błąd → stan.
 */

export async function createRecipeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let id: string;
  try {
    ({ id } = await getAdminCore().recipes.create.execute(readRecipeForm(formData)));
  } catch (error) {
    return toFormError(error);
  }
  // Poza try: `redirect` rzuca wyjątek sterujący, którego nie wolno złapać.
  redirect(`/przepisy/${id}?dodano=1`);
}

export async function updateRecipeAction(
  recipeId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await getAdminCore().recipes.update.execute({
      recipeId,
      // Wersja wczytana przez formularz: zapis ze starej karty dostaje konflikt, nie nadpisuje.
      version: String(formData.get("version") ?? ""),
      ...readRecipeForm(formData),
    });
  } catch (error) {
    return toFormError(error);
  }
  // Odśwież stronę: nowa wersja przepisu, braki do publikacji i dozwolone zmiany statusu.
  refresh();
  return { status: "saved", message: "Zapisano zmiany.", at: Date.now() };
}

/**
 * Pola proste jako tekst (liczby parsuje schemat w use case'ie), kroki i wskazówki jako
 * powtórzone pola (kolejność z formularza). Składniki z zamiennikami i sekcje (sos, dip…) to
 * zagnieżdżone listy, więc formularz wysyła je jako JSON w ukrytych polach; kształt sprawdza zod
 * w use case'ie.
 */
function readRecipeForm(formData: FormData): RecipeDetailsInput {
  const text = (key: string) => String(formData.get(key) ?? "");
  return {
    name: text("name"),
    groupIds: formData.getAll("groupId").map(String),
    prepTimeMinutes: text("prepTimeMinutes"),
    totalTimeMinutes: text("totalTimeMinutes"),
    baseServings: text("baseServings"),
    steps: formData.getAll("step").map(String),
    tips: formData.getAll("tip").map(String),
    ingredients: parseJsonList<RecipeDetailsInput["ingredients"]>(
      formData,
      "ingredients",
      "składników",
    ),
    sections: parseJsonList<RecipeDetailsInput["sections"]>(formData, "sections", "sekcji"),
  };
}

/**
 * Lista z ukrytego pola JSON. Brak pola albo zepsuty JSON to złe żądanie, nie pusta lista:
 * zapis skasowałby składniki albo sekcje przepisu. Pustą listę formularz wysyła jawnie jako "[]".
 */
function parseJsonList<T>(formData: FormData, field: string, what: string): T {
  const raw = formData.get(field);
  if (raw === null) {
    throw new ValidationError({
      [field]: `Brak listy ${what} w formularzu. Odśwież stronę i spróbuj ponownie.`,
    });
  }
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    throw new ValidationError({
      [field]: `Nie udało się odczytać ${what}. Odśwież stronę i spróbuj ponownie.`,
    });
  }
}

/**
 * Zmiana statusu przepisu: jedna akcja z polem `op` (jak przy produkcie), żeby formularze statusu
 * miały wspólny stan. Reguły przejść (np. publikacja tylko pełnego szkicu) są w domenie.
 */
export async function changeRecipeStatusAction(
  recipeId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const op = String(formData.get("op") ?? "");
  const core = getAdminCore();
  try {
    if (op === "publish") await core.recipes.publish.execute({ recipeId });
    else if (op === "archive") await core.recipes.archive.execute({ recipeId });
    else if (op === "delete") await core.recipes.delete.execute({ recipeId });
    else return { status: "error", error: "Nieznana operacja.", fieldErrors: {}, at: Date.now() };
  } catch (error) {
    return toFormError(error);
  }
  if (op === "delete") redirect("/?usunieto=1");
  refresh();
  const message = op === "publish" ? "Opublikowano przepis." : "Zarchiwizowano przepis.";
  return { status: "saved", message, at: Date.now() };
}

/**
 * Zdjęcie przepisu: osobny formularz z polem `op` (`save` z plikiem `image` albo `remove`).
 * Typ i rozmiar sprawdza use case; plik większy niż limit Server Action (11 MB w `next.config.ts`)
 * zatrzymuje formularz w przeglądarce.
 */
export async function changeRecipeImageAction(
  recipeId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const op = String(formData.get("op") ?? "");
  const images = getAdminCore().recipes.image;
  try {
    if (op === "save") {
      const file = formData.get("image");
      if (!(file instanceof File)) throw new ValidationError({ image: "Wybierz plik ze zdjęciem" });
      const bytes = new Uint8Array(await file.arrayBuffer());
      await images.set.execute({ recipeId, type: file.type, bytes });
    } else if (op === "remove") {
      await images.remove.execute({ recipeId });
    } else {
      return { status: "error", error: "Nieznana operacja.", fieldErrors: {}, at: Date.now() };
    }
  } catch (error) {
    return toFormError(error);
  }
  refresh();
  const message = op === "save" ? "Zapisano zdjęcie." : "Usunięto zdjęcie.";
  return { status: "saved", message, at: Date.now() };
}

/**
 * Listy wyboru formularza przepisu (grupy, produkty) po powrocie do karty, np. po dodaniu grupy
 * albo produktu w nowej karcie (`useDictionaryOnReturn`). Tylko odczyt.
 */
export async function loadRecipeOptionsAction(
  recipeId?: string,
): Promise<Pick<RecipeFormDto, "groups" | "products">> {
  const { groups, products } = await getAdminCore().recipes.form.execute({ recipeId });
  return { groups, products };
}
