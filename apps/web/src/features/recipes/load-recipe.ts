import { getCore, MAX_SERVINGS, NotFoundError, ZodError, type RecipeDetailsDto } from "@sano/core";
import { notFound } from "next/navigation";
import { connection } from "next/server";

/**
 * Przepis przeliczony na porcje z `?porcje=`. Wołać w komponencie renderowanym w <Suspense>,
 * bo `notFound()` musi być rzucone w ścieżce renderowania.
 *
 * - Nieistniejące lub niepoprawne id (nie UUID) → `notFound()`.
 * - Niepoprawne `?porcje` (`abc`, `0`, `99`, `1.5`) → bazowa liczba porcji, bez błędu.
 */
export async function loadRecipe(
  id: string,
  servingsParam: string | string[] | undefined,
): Promise<RecipeDetailsDto> {
  // Dane z bazy tylko w czasie żądania: `next build` nie łączy się z bazą.
  await connection();
  try {
    return await getCore().getRecipeDetails.execute({
      recipeId: id,
      servings: parseServings(servingsParam),
    });
  } catch (error) {
    // Porcje są już poprawne, więc ZodError może dotyczyć tylko id.
    if (error instanceof NotFoundError || error instanceof ZodError) notFound();
    throw error;
  }
}

function parseServings(param: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const servings = Number(raw);
  return servings >= 1 && servings <= MAX_SERVINGS ? servings : undefined;
}
