import type { HouseholdMeasure, Product } from "../catalog/product";
import type { Recipe } from "../recipes/recipe";
import { scaleRecipe } from "../recipes/portion-calculator";
import { invariant } from "../shared/domain-error";
import { Grams } from "../shared/grams";
import type { HouseholdMeasureId, ProductId, RecipeId } from "../shared/ids";
import type { DayPlan } from "./day-plan";
import { MEAL_SERVINGS } from "./day-summary";
import type { ShoppingList } from "./shopping-list";

/** Przepis na liście: ile ma posiłków w dniach listy i ile porcji kupujemy. */
export interface ShoppingRecipe {
  readonly recipe: Recipe;
  /** Zaplanowane posiłki z tym przepisem w dniach listy (domyślna liczba porcji). */
  readonly plannedMeals: number;
  /** Porcje do kupienia: ręczne z listy albo `plannedMeals`. 0 = nie kupuję. */
  readonly servings: number;
  /** Czy porcje ustawiono ręcznie. */
  readonly overridden: boolean;
}

/** Z którego przepisu i ile gramów pochodzi pozycja. */
export interface ShoppingItemSource {
  readonly recipe: Recipe;
  readonly grams: Grams;
}

/** Pozycja listy: produkt z sumą gramów ze wszystkich przepisów (część główna i sekcje). */
export interface ShoppingItem {
  readonly product: Product;
  readonly grams: Grams;
  /** Miara domowa, gdy wszystkie wystąpienia produktu mają tę samą miarę. */
  readonly measure?: HouseholdMeasure;
  /** Ile miar domowych odpowiada gramaturze (bez zaokrągleń). */
  readonly measureQuantity?: number;
  readonly checked: boolean;
  /** Przepisy w kolejności listy przepisów. */
  readonly sources: readonly ShoppingItemSource[];
}

export interface ShoppingListContents {
  /** Przepisy z zaplanowanych posiłków, po nazwie (pl). */
  readonly recipes: readonly ShoppingRecipe[];
  /** Produkty po nazwie (pl). Przepisy z 0 porcji nie dodają pozycji. */
  readonly items: readonly ShoppingItem[];
  /** Zaplanowane posiłki bez przepisu w dniach listy: lista jest niepełna. */
  readonly mealsWithoutRecipe: number;
}

/**
 * Serwis domenowy: pozycje listy zakupów z planu właściciela.
 * - Tylko zaplanowane posiłki (zjedzony już zjedzono, pominiętego nie będzie), 1 porcja na posiłek
 *   (`MEAL_SERVINGS`), a ręczne porcje z listy zastępują liczbę posiłków przepisu.
 * - Pozycja to produkt: gramy z części głównej i sekcji wszystkich przepisów się sumują.
 *   Zamienniki nie wchodzą (są tylko do podglądu).
 * - Miara domowa tylko wtedy, gdy każdy wiersz produktu ma tę samą miarę; inaczej same gramy.
 * - Przepisu, którego nie ma w `recipes` (usunięty w bazie), nie liczymy, a jego posiłek idzie do
 *   `mealsWithoutRecipe`. Ręczne porcje przepisu, którego nie ma już w planie, nic nie dodają.
 * `plans`: plany właściciela na dni listy (dzień bez zapisu: podgląd z szablonu). Bez zaokrągleń.
 */
export function buildShoppingList(
  list: ShoppingList,
  plans: readonly DayPlan[],
  recipes: ReadonlyMap<RecipeId, Recipe>,
  products: ReadonlyMap<ProductId, Product>,
): ShoppingListContents {
  const dates = new Set(list.dates);
  const plannedMeals = new Map<RecipeId, number>();
  let mealsWithoutRecipe = 0;
  for (const plan of plans) {
    invariant(plan.profileId === list.ownerId, "Plan innego profilu niż właściciel listy");
    if (!dates.has(plan.date)) continue;
    for (const meal of plan.meals) {
      if (meal.state !== "PLANNED") continue;
      if (meal.recipeId && recipes.has(meal.recipeId)) {
        plannedMeals.set(meal.recipeId, (plannedMeals.get(meal.recipeId) ?? 0) + 1);
      } else {
        mealsWithoutRecipe++;
      }
    }
  }

  const shoppingRecipes = [...plannedMeals]
    .map(([recipeId, meals]): ShoppingRecipe => {
      const manual = list.servings.get(recipeId);
      return {
        recipe: recipes.get(recipeId)!,
        plannedMeals: meals,
        servings: manual ?? meals,
        overridden: manual !== undefined,
      };
    })
    .sort((a, b) => byName(a.recipe.name, b.recipe.name));

  const rows = new Map<ProductId, ItemRows>();
  for (const { recipe, servings } of shoppingRecipes) {
    if (servings === 0) continue;
    const scaled = scaleRecipe(recipe, MEAL_SERVINGS, products);
    const lines = [scaled.ingredients, ...scaled.sections.map((s) => s.ingredients)].flat();
    for (const line of lines) {
      const grams = line.grams.multiply(servings);
      const entry = rows.get(line.product.id) ?? {
        product: line.product,
        grams: Grams.zero(),
        measureIds: new Set(),
        sources: new Map(),
      };
      entry.grams = entry.grams.add(grams);
      entry.measureIds.add(line.measure?.id);
      entry.sources.set(recipe.id, {
        recipe,
        grams: (entry.sources.get(recipe.id)?.grams ?? Grams.zero()).add(grams),
      });
      rows.set(line.product.id, entry);
    }
  }

  const items = [...rows.values()]
    .map(({ product, grams, measureIds, sources }): ShoppingItem => {
      const [onlyMeasureId] = measureIds;
      const measure =
        measureIds.size === 1 && onlyMeasureId ? product.measure(onlyMeasureId) : undefined;
      return {
        product,
        grams,
        measure,
        measureQuantity: measure ? grams.value / measure.grams.value : undefined,
        checked: list.checked.has(product.id),
        sources: [...sources.values()],
      };
    })
    .sort((a, b) => byName(a.product.name, b.product.name));

  return { recipes: shoppingRecipes, items, mealsWithoutRecipe };
}

interface ItemRows {
  readonly product: Product;
  grams: Grams;
  /** `undefined` w zbiorze = wiersz bez miary. */
  readonly measureIds: Set<HouseholdMeasureId | undefined>;
  readonly sources: Map<RecipeId, ShoppingItemSource>;
}

function byName(a: string, b: string): number {
  return a.localeCompare(b, "pl");
}
