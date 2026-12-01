import { MAX_SERVINGS, NotFoundError, ZodError, type RecipeDetailsDto } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

type ServingsParam = string | string[] | undefined;

/**
 * Przepis przeliczony na porcje z `?porcje=`. Wołać w komponencie renderowanym w <Suspense>
 * (albo w `generateMetadata`), bo `notFound()` musi być rzucone w ścieżce renderowania.
 *
 * - Nieistniejące lub niepoprawne id (nie UUID) → `notFound()`.
 * - Niepoprawne `?porcje` (`abc`, `0`, `99`, `1.5`) → bazowa liczba porcji, bez błędu.
 *
 * Strona i `generateMetadata` dostają ten sam wynik z jednego zapytania (React `cache`).
 */
export function loadRecipe(id: string, servingsParam: ServingsParam): Promise<RecipeDetailsDto> {
  // Klucz `cache` porównuje argumenty przez ===, więc tablicę z adresu zamieniamy na liczbę.
  return loadRecipeCached(id, parseServings(servingsParam));
}

const loadRecipeCached = cache(
  async (id: string, servings: number | undefined): Promise<RecipeDetailsDto> => {
    // Dane z bazy tylko w czasie żądania: `next build` nie łączy się z bazą.
    await connection();
    try {
      return await getWebCore().recipes.details.execute({ recipeId: id, servings });
    } catch (error) {
      if (error instanceof NotFoundError || isInvalidRecipeId(error)) notFound();
      throw error;
    }
  },
);

/** Tylko błąd walidacji id oznacza „nie ma takiego przepisu”. Inne błędy wejścia to bug. */
function isInvalidRecipeId(error: unknown): boolean {
  return error instanceof ZodError && error.issues.some((issue) => issue.path[0] === "recipeId");
}

function parseServings(param: ServingsParam): number | undefined {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const servings = Number(raw);
  return servings >= 1 && servings <= MAX_SERVINGS ? servings : undefined;
}
