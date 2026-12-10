import type { Product } from "../catalog/product";
import type { HouseholdMeasureId, ProductId } from "../shared/ids";
import type { Recipe, RecipeDetails, RecipeIngredient } from "./recipe";

/** Naruszenie reguły produktu w konkretnym wierszu formularza. */
export interface RecipeProductIssue {
  /**
   * Ścieżka pola, np. `ingredients.2.productId`, `ingredients.0.substitutes.1.measureId`,
   * w sekcji `sections.1.ingredients.0.productId`.
   */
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
 * Role liczymy w obrębie części: archiwalny produkt z części głównej nie trafi do nowej sekcji
 * (i odwrotnie). Sekcje dostają nowe id przy każdym zapisie, więc z zapisaną wersją wiążemy je
 * po nazwie (unikalnej w przepisie bez rozróżniania wielkości liter): sekcja przemianowana albo
 * nowa nie ma poprzedniej wersji, więc jej produkty muszą być opublikowane.
 *
 * Zwraca listę naruszeń ze ścieżkami pól, żeby UI pokazało błąd przy właściwym wierszu.
 * @param products produkty z `referencedProductIds` (brakujące = nie istnieją).
 * @param previous zapisana wersja przepisu (brak przy nowym przepisie).
 */
export function checkRecipeProducts(
  details: Pick<RecipeDetails, "ingredients" | "sections">,
  products: readonly Product[],
  previous?: Pick<RecipeDetails, "ingredients" | "sections">,
): RecipeProductIssue[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  // Klucze ról z częścią na początku (`partKey`), żeby rola z jednej części nie przeszła do innej.
  const previousParts = previous ? allParts(previous) : [];
  const previousIngredients = new Set(
    previousParts.flatMap((part) => part.ingredients.map((i) => roleKey(part.key, i.productId))),
  );
  const previousSubstituteProducts = new Set(
    previousParts.flatMap((part) =>
      part.ingredients.flatMap((i) => i.substitutes.map((s) => roleKey(part.key, s.productId))),
    ),
  );
  const previousSubstitutes = new Set(
    previousParts.flatMap((part) =>
      part.ingredients.flatMap((i) =>
        i.substitutes.map((s) => roleKey(part.key, pairKey(i.productId, s.productId))),
      ),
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

  for (const part of allParts(details)) {
    part.ingredients.forEach((ingredient, index) => {
      const path = `${part.path}.${index}`;
      checkRow(
        path,
        ingredient.productId,
        ingredient.measureId,
        previousIngredients.has(roleKey(part.key, ingredient.productId)),
      );
      ingredient.substitutes.forEach((substitute, subIndex) => {
        checkRow(
          `${path}.substitutes.${subIndex}`,
          substitute.productId,
          substitute.measureId,
          previousSubstitutes.has(
            roleKey(part.key, pairKey(ingredient.productId, substitute.productId)),
          ),
          previousSubstituteProducts.has(roleKey(part.key, substitute.productId)),
        );
      });
    });
  }
  return issues;
}

/**
 * Składniki każdej części przepisu: ścieżka listy w formularzu i klucz części do porównania
 * z zapisaną wersją (część główna stała, sekcja po nazwie bez rozróżniania wielkości liter).
 */
function allParts(
  details: Pick<RecipeDetails, "ingredients" | "sections">,
): { path: string; key: string; ingredients: readonly RecipeIngredient[] }[] {
  return [
    { path: "ingredients", key: "main", ingredients: details.ingredients },
    ...details.sections.map((section, index) => ({
      path: `sections.${index}.ingredients`,
      key: `section:${section.name.trim().toLocaleLowerCase("pl")}`,
      ingredients: section.ingredients,
    })),
  ];
}

function roleKey(partKey: string, value: string): string {
  return `${partKey}|${value}`;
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
