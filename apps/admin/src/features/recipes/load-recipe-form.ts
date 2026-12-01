import "server-only";
import { NotFoundError, ZodError, type RecipeFormDto } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

/**
 * Dane formularza przepisu do strony i metadanych (jeden odczyt na żądanie).
 * Bez `id`: nowy przepis (same opcje). Brak albo zły id → 404.
 */
export const loadRecipeForm = cache(async (id?: string): Promise<RecipeFormDto> => {
  await connection();
  try {
    return await getAdminCore().recipes.form.execute({ recipeId: id });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ZodError) notFound();
    throw error;
  }
});
