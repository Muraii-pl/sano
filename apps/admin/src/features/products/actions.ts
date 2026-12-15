"use server";

import { type FormState } from "@sano/ui";
import { type MeasureUnitDto, type ProductDetailsInput } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { toFormError } from "@/features/forms/action-result";

/**
 * Server Actions produktów. To publiczne endpointy HTTP (admin bez logowania, tylko w VPN),
 * więc walidacja i reguły statusu są w use case'ach, a tutaj tylko FormData → wejście i błąd → stan.
 */

export async function createProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  let id: string;
  try {
    ({ id } = await getAdminCore().catalog.products.create.execute(readProductForm(formData)));
  } catch (error) {
    return toFormError(error);
  }
  // Poza try: `redirect` rzuca wyjątek sterujący, którego nie wolno złapać.
  redirect(`/produkty/${id}?dodano=1`);
}

export async function updateProductAction(
  productId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await getAdminCore().catalog.products.update.execute({
      productId,
      ...readProductForm(formData),
    });
  } catch (error) {
    return toFormError(error);
  }
  // Odśwież stronę: nowe miary dostają id, a formularz startuje od zapisanych wartości.
  refresh();
  return { status: "saved", message: "Zapisano zmiany.", at: Date.now() };
}

/** Pola tekstowe bez konwersji: liczby z przecinkiem parsuje schemat w use case'ie. */
function readProductForm(formData: FormData): ProductDetailsInput {
  const text = (key: string) => String(formData.get(key) ?? "");
  const ids = formData.getAll("measureId").map(String);
  const unitIds = formData.getAll("measureUnitId").map(String);
  const grams = formData.getAll("measureGrams").map(String);
  return {
    name: text("name"),
    kcal: text("kcal"),
    protein: text("protein"),
    fat: text("fat"),
    carbs: text("carbs"),
    measures: unitIds.map((unitId, i) => ({
      id: ids[i] || undefined,
      unitId,
      grams: grams[i] ?? "",
    })),
  };
}

/**
 * Zmiana statusu produktu: jedna akcja z polem `op`, żeby formularze statusu miały jeden wspólny
 * stan (komunikat zawsze z ostatniej operacji). Reguły przejść są w domenie.
 */
export async function changeProductStatusAction(
  productId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const op = String(formData.get("op") ?? "");
  const core = getAdminCore();
  try {
    if (op === "publish") await core.catalog.products.publish.execute({ productId });
    else if (op === "archive") await core.catalog.products.archive.execute({ productId });
    else if (op === "delete") await core.catalog.products.delete.execute({ productId });
    else return { status: "error", error: "Nieznana operacja.", fieldErrors: {}, at: Date.now() };
  } catch (error) {
    return toFormError(error);
  }
  if (op === "delete") redirect("/produkty?usunieto=1");
  refresh();
  const message = op === "publish" ? "Opublikowano produkt." : "Zarchiwizowano produkt.";
  return { status: "saved", message, at: Date.now() };
}

/**
 * Słownik miar do listy wyboru formularza produktu po powrocie do karty, np. po dodaniu miary
 * w nowej karcie (`useDictionaryOnReturn`). Tylko odczyt.
 */
export async function loadMeasureUnitsAction(): Promise<MeasureUnitDto[]> {
  return getAdminCore().catalog.measureUnits.list.execute();
}
