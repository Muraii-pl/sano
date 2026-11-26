import type { HouseholdMeasure, Product } from "../catalog/product";
import { DomainError } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type { HouseholdMeasureId, ProductId, RecipeIngredientId } from "../shared/ids";
import { Nutrition } from "../shared/nutrition";
import type { Servings } from "../shared/servings";
import type { Recipe } from "./recipe";

/** Ilość produktu przeliczona na porcje: gramy, miara domowa i makro dla tej ilości. */
export interface ScaledAmount {
  readonly product: Product;
  readonly grams: Grams;
  readonly measure?: HouseholdMeasure;
  /** Ile miar domowych odpowiada gramaturze (bez zaokrągleń). */
  readonly measureQuantity?: number;
  readonly nutrition: Nutrition;
}

export interface ScaledIngredient extends ScaledAmount {
  readonly ingredientId: RecipeIngredientId;
  /** Zamienniki do podglądu: przeliczone tak samo, ale nie wchodzą do makro przepisu. */
  readonly substitutes: readonly ScaledAmount[];
}

export interface ScaledRecipe {
  readonly servings: Servings;
  readonly ingredients: readonly ScaledIngredient[];
  readonly totalNutrition: Nutrition;
  readonly nutritionPerServing: Nutrition;
}

/**
 * Serwis domenowy: przelicza przepis na zadaną liczbę porcji.
 * Składniki i zamienniki przeliczane są tą samą regułą; makro przepisu liczymy tylko ze składników.
 * Reguły: docs/architecture.md#przeliczanie-porcji. Bez zaokrągleń. Zaokrągla dopiero warstwa prezentacji.
 */
export function scaleRecipe(
  recipe: Recipe,
  servings: Servings,
  products: ReadonlyMap<ProductId, Product>,
): ScaledRecipe {
  const ratio = servings.ratioTo(recipe.baseServings);
  const ingredients = recipe.ingredients.map((ingredient) => ({
    ingredientId: ingredient.id,
    ...scaleAmount(ingredient, ratio, products),
    substitutes: ingredient.substitutes.map((s) => scaleAmount(s, ratio, products)),
  }));
  const totalNutrition = ingredients.reduce((sum, i) => sum.add(i.nutrition), Nutrition.zero());
  return {
    servings,
    ingredients,
    totalNutrition,
    nutritionPerServing: totalNutrition.scale(1 / servings.value),
  };
}

interface Amount {
  readonly productId: ProductId;
  readonly grams: Grams;
  readonly measureId?: HouseholdMeasureId;
}

function scaleAmount(
  amount: Amount,
  ratio: number,
  products: ReadonlyMap<ProductId, Product>,
): ScaledAmount {
  const product = products.get(amount.productId);
  if (!product) throw new DomainError(`Brak produktu ${amount.productId} w katalogu`);

  const grams = amount.grams.multiply(ratio);
  const measure = amount.measureId ? product.measure(amount.measureId) : undefined;
  return {
    product,
    grams,
    measure,
    measureQuantity: measure ? grams.value / measure.grams.value : undefined,
    nutrition: product.nutritionFor(grams),
  };
}
