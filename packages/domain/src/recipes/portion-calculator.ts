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
import { resolveSteps, type ResolvedStepSegment } from "./recipe-step";

/** Ilość produktu przeliczona na porcje: gramy, miara domowa i makro dla tej ilości. */
export interface ScaledAmount {
  readonly product: Product;
  readonly grams: Grams;
  readonly measure?: HouseholdMeasure;
  /** Ile miar domowych odpowiada gramaturze (bez zaokrągleń). */
  readonly measureQuantity?: number;
  readonly nutrition: Nutrition;
}

/**
 * Fragment kroku po przeliczeniu: tekst albo odwołanie do składnika (zamiennika) z ilością
 * przeliczoną tą samą proporcją co składniki (miara z wskazanego wiersza).
 */
export type ScaledStepSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "amount"; readonly amount: ScaledAmount };

/** Krok jako segmenty, w kolejności tekstu. */
export type ScaledStep = readonly ScaledStepSegment[];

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

/** Kroki przepisu z odwołaniami przeliczonymi na porcje: część główna i sekcje (po indeksie). */
export interface ScaledSteps {
  readonly steps: readonly ScaledStep[];
  readonly sections: readonly (readonly ScaledStep[])[];
}

/**
 * Serwis domenowy: kroki z odwołaniami do składników przeliczone tą samą proporcją co składniki
 * (`scaleRecipe`), z miarą wskazanego wiersza; reszta jak w `resolveSteps`. Osobno od
 * `scaleRecipe`, bo kroki czyta tylko ekran przepisu (i podgląd w adminie), a nie plan dnia
 * ani listy. Odwołanie do produktu spoza katalogu znika z kroku zamiast wyłączać ekran
 * (przepis odtworzony z bazy bez reguł zapisu). Makro odwołań nie istnieje: to podział ilości,
 * która już jest w składnikach.
 */
export function scaleRecipeSteps(
  recipe: Recipe,
  servings: Servings,
  products: ReadonlyMap<ProductId, Product>,
): ScaledSteps {
  const ratio = servings.ratioTo(recipe.baseServings);
  const resolved = resolveSteps(recipe);
  const scaleStep = (segments: readonly ResolvedStepSegment[]): ScaledStep =>
    segments.flatMap((segment): ScaledStepSegment[] => {
      if (segment.kind === "text") return [segment];
      const { row, grams } = segment.reference;
      if (!products.has(row.productId)) return [];
      return [{ kind: "amount", amount: scaleAmount({ ...row, grams }, ratio, products) }];
    });
  return {
    steps: resolved.steps.map(scaleStep),
    sections: recipe.sections.map((_, index) => (resolved.sections[index] ?? []).map(scaleStep)),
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
