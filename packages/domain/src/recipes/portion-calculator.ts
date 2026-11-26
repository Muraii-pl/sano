import type { HouseholdMeasure, Product } from "../catalog/product";
import { DomainError } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type { IngredientSubstituteId, ProductId, RecipeIngredientId } from "../shared/ids";
import { Nutrition } from "../shared/nutrition";
import type { Servings } from "../shared/servings";
import type { Recipe, RecipeIngredient } from "./recipe";

/** Wybrane zamienniki: składnik przepisu → zamiennik, który ma go zastąpić. */
export type SubstituteSelection = ReadonlyMap<RecipeIngredientId, IngredientSubstituteId>;

export interface ScaledIngredient {
  readonly ingredientId: RecipeIngredientId;
  readonly product: Product;
  readonly grams: Grams;
  readonly measure?: HouseholdMeasure;
  /** Ile miar domowych odpowiada gramaturze (bez zaokrągleń). */
  readonly measureQuantity?: number;
  readonly nutrition: Nutrition;
  readonly isSubstitute: boolean;
}

export interface ScaledRecipe {
  readonly servings: Servings;
  readonly ingredients: readonly ScaledIngredient[];
  readonly totalNutrition: Nutrition;
  readonly nutritionPerServing: Nutrition;
}

/**
 * Serwis domenowy: przelicza przepis na zadaną liczbę porcji, z uwzględnieniem zamienników.
 * Reguły: docs/architecture.md#przeliczanie-porcji. Bez zaokrągleń. Zaokrągla dopiero warstwa prezentacji.
 */
export function scaleRecipe(
  recipe: Recipe,
  servings: Servings,
  products: ReadonlyMap<ProductId, Product>,
  selection: SubstituteSelection = new Map(),
): ScaledRecipe {
  const ratio = servings.ratioTo(recipe.baseServings);
  const ingredients = recipe.ingredients.map((ingredient) =>
    scaleIngredient(ingredient, ratio, products, selection.get(ingredient.id)),
  );
  const totalNutrition = ingredients.reduce((sum, i) => sum.add(i.nutrition), Nutrition.zero());
  return {
    servings,
    ingredients,
    totalNutrition,
    nutritionPerServing: totalNutrition.scale(1 / servings.value),
  };
}

function scaleIngredient(
  ingredient: RecipeIngredient,
  ratio: number,
  products: ReadonlyMap<ProductId, Product>,
  substituteId: IngredientSubstituteId | undefined,
): ScaledIngredient {
  const substitute = substituteId
    ? ingredient.substitutes.find((s) => s.id === substituteId)
    : undefined;
  if (substituteId && !substitute) {
    throw new DomainError(`Zamiennik ${substituteId} nie należy do składnika ${ingredient.id}`);
  }

  const productId = substitute?.productId ?? ingredient.productId;
  const product = products.get(productId);
  if (!product) throw new DomainError(`Brak produktu ${productId} w katalogu`);

  const grams = (substitute?.grams ?? ingredient.grams).multiply(ratio);
  // Miara domowa dotyczy oryginalnego produktu; dla zamiennika pokazujemy tylko gramy.
  const measure =
    !substitute && ingredient.measureId ? product.measure(ingredient.measureId) : undefined;

  return {
    ingredientId: ingredient.id,
    product,
    grams,
    measure,
    measureQuantity: measure ? grams.value / measure.grams.value : undefined,
    nutrition: product.nutritionFor(grams),
    isSubstitute: Boolean(substitute),
  };
}
