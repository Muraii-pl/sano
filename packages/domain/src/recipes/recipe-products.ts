import type { Product } from "../catalog/product";
import type { HouseholdMeasureId, ProductId } from "../shared/ids";
import type { Recipe, RecipeDetails } from "./recipe";

/** Naruszenie reguły produktu w konkretnym wierszu formularza. */
export interface RecipeProductIssue {
  /** Ścieżka pola, np. `ingredients.2.productId`, `ingredients.0.substitutes.1.measureId`. */
  readonly path: string;
  readonly message: string;
}

/**
 * Reguły przepisu zależne od katalogu produktów (nie da się ich sprawdzić w `Recipe.create`):
 * - produkt składnika i zamiennika musi istnieć;
 * - nowy w przepisie produkt musi być opublikowany (`isAvailableForNewRecipes`). Archiwalny albo
 *   szkic zostaje tylko w swojej dotychczasowej roli (zapisana wersja: `previous`), żeby edycja
 *   kroków nie wymuszała wymiany produktów, ale produkt nie „rozlał się” na nowe wiersze:
 *   jako składnik, jeśli był składnikiem; jako zamiennik, jeśli był zamiennikiem tego samego składnika;
 * - miara musi należeć do produktu z tego samego wiersza.
 *
 * Zwraca listę naruszeń ze ścieżkami pól, żeby UI pokazało błąd przy właściwym wierszu.
 * @param products produkty z `referencedProductIds` (brakujące = nie istnieją).
 * @param previous zapisana wersja przepisu (brak przy nowym przepisie).
 */
export function checkRecipeProducts(
  details: Pick<RecipeDetails, "ingredients">,
  products: readonly Product[],
  previous?: Pick<RecipeDetails, "ingredients">,
): RecipeProductIssue[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const previousIngredients = new Set(previous?.ingredients.map((i) => i.productId));
  const previousSubstituteProducts = new Set(
    previous?.ingredients.flatMap((i) => i.substitutes.map((s) => s.productId)),
  );
  const previousSubstitutes = new Set(
    previous?.ingredients.flatMap((i) =>
      i.substitutes.map((s) => pairKey(i.productId, s.productId)),
    ),
  );
  const issues: RecipeProductIssue[] = [];

  const checkRow = (
    path: string,
    productId: ProductId,
    measureId: HouseholdMeasureId | undefined,
    keptFromPrevious: boolean,
    /** Zamiennik był w przepisie, ale pod innym produktem składnika (składnik wymieniono). */
    movedFromOtherIngredient = false,
  ) => {
    const product = byId.get(productId);
    if (!product) {
      issues.push({ path: `${path}.productId`, message: "Wybrany produkt nie istnieje" });
      return;
    }
    if (!product.isAvailableForNewRecipes() && !keptFromPrevious) {
      const reason = product.status === "DRAFT" ? "jest szkicem" : "jest zarchiwizowany";
      issues.push({
        path: `${path}.productId`,
        message: movedFromOtherIngredient
          ? `Składnik się zmienił, a zamiennik „${product.name}” ${reason}: wybierz inny zamiennik`
          : `Produkt „${product.name}” ${reason}: nie można go dodać do przepisu`,
      });
    }
    if (measureId !== undefined && !product.measure(measureId)) {
      issues.push({
        path: `${path}.measureId`,
        message: `Ta miara nie należy do produktu „${product.name}”`,
      });
    }
  };

  details.ingredients.forEach((ingredient, index) => {
    const path = `ingredients.${index}`;
    checkRow(
      path,
      ingredient.productId,
      ingredient.measureId,
      previousIngredients.has(ingredient.productId),
    );
    ingredient.substitutes.forEach((substitute, subIndex) => {
      checkRow(
        `${path}.substitutes.${subIndex}`,
        substitute.productId,
        substitute.measureId,
        previousSubstitutes.has(pairKey(ingredient.productId, substitute.productId)),
        previousSubstituteProducts.has(substitute.productId),
      );
    });
  });
  return issues;
}

/**
 * Pełna lista braków do publikacji: treść (`Recipe.publicationIssues`) i produkty. Nowy przepis
 * pojawia się w aplikacji, więc wszystkie jego produkty muszą być opublikowane: archiwalny
 * (zarchiwizowany po zapisaniu szkicu) trzeba wymienić (decyzja 2026-11-30). Już opublikowane
 * przepisy zachowują archiwalne produkty (`checkRecipeProducts`).
 * @param products produkty z `recipe.referencedProductIds()` (brakujące = nie istnieją).
 */
export function recipePublicationIssues(recipe: Recipe, products: readonly Product[]): string[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const productIssues = recipe.referencedProductIds().map((id) => {
    const product = byId.get(id);
    if (!product) return "Jeden z produktów nie istnieje w katalogu: odśwież stronę";
    if (product.isAvailableForNewRecipes()) return null;
    return product.status === "ARCHIVED"
      ? `Wymień archiwalny produkt „${product.name}”`
      : `Opublikuj albo wymień produkt-szkic „${product.name}”`;
  });
  return [...recipe.publicationIssues(), ...productIssues.filter((i) => i !== null)];
}

function pairKey(ingredientProductId: ProductId, substituteProductId: ProductId): string {
  return `${ingredientProductId}:${substituteProductId}`;
}
