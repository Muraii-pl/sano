import type { HouseholdMeasure, Product } from "../catalog/product";
import { DomainError } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type {
  HouseholdMeasureId,
  ProductId,
  RecipeIngredientId,
  RecipeSectionId,
} from "../shared/ids";
import { Nutrition } from "../shared/nutrition";
import type { Servings } from "../shared/servings";
import type { Recipe, RecipeIngredient } from "./recipe";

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

/** Sekcja (sos, dip…) przeliczona tą samą proporcją co część główna. */
export interface ScaledSection {
  readonly sectionId: RecipeSectionId;
  readonly name: string;
  readonly ingredients: readonly ScaledIngredient[];
  /** Kroki sekcji bez zmian (kroki się nie przeliczają), żeby ekran nie łączył sekcji z przepisem. */
  readonly steps: readonly string[];
}

export interface ScaledRecipe {
  readonly servings: Servings;
  /** Składniki części głównej. */
  readonly ingredients: readonly ScaledIngredient[];
  /** Sekcje w kolejności przepisu. */
  readonly sections: readonly ScaledSection[];
  /** Makro wszystkich części (główna i sekcje), bez zamienników. */
  readonly totalNutrition: Nutrition;
  readonly nutritionPerServing: Nutrition;
}

/**
 * Serwis domenowy: przelicza przepis na zadaną liczbę porcji.
 * Składniki i zamienniki przeliczane są tą samą regułą; makro przepisu liczymy tylko ze składników.
 * Porcje są jedne dla całego przepisu: sekcje (sos, dip…) przelicza ta sama proporcja, a ich
 * składniki wchodzą do makro przepisu (sos też się je).
 * Reguły: docs/architecture.md#przeliczanie-porcji. Bez zaokrągleń. Zaokrągla dopiero warstwa prezentacji.
 */
export function scaleRecipe(
  recipe: Recipe,
  servings: Servings,
  products: ReadonlyMap<ProductId, Product>,
): ScaledRecipe {
  const ratio = servings.ratioTo(recipe.baseServings);
  const scaleIngredients = (list: readonly RecipeIngredient[]): ScaledIngredient[] =>
    list.map((ingredient) => ({
      ingredientId: ingredient.id,
      ...scaleAmount(ingredient, ratio, products),
      substitutes: ingredient.substitutes.map((s) => scaleAmount(s, ratio, products)),
    }));
  const ingredients = scaleIngredients(recipe.ingredients);
  const sections = recipe.sections.map((section) => ({
    sectionId: section.id,
    name: section.name,
    ingredients: scaleIngredients(section.ingredients),
    steps: section.steps,
  }));
  const totalNutrition = [ingredients, ...sections.map((s) => s.ingredients)]
    .flat()
    .reduce((sum, i) => sum.add(i.nutrition), Nutrition.zero());
  return {
    servings,
    ingredients,
    sections,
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
