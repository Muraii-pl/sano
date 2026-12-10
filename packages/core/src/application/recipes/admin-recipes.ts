import {
  RECIPE_STATUSES,
  recipePublicationIssues,
  scaleRecipe,
  type Product,
  type ProductId,
  type ProductRepository,
  type Recipe,
  type RecipeGroupId,
  type RecipeIngredient,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeRepository,
  type SettingsRepository,
} from "@sano/domain";
import { z } from "zod";
import { NotFoundError } from "../errors";
import type {
  AdminRecipeSummaryDto,
  RecipeEditDto,
  RecipeFormDto,
  RecipeIngredientEditDto,
  RecipeProductOptionDto,
} from "./dto";
import { loadProductsFor } from "./product-lookup";
import { markupContext, markupParts, stepToMarkup } from "./step-markup";

export const listRecipesForAdminInput = z.object({
  query: z.string().trim().max(100).optional(),
  status: z.enum(RECIPE_STATUSES).optional(),
  groupId: z.uuid().optional(),
});
export type ListRecipesForAdminInput = z.input<typeof listRecipesForAdminInput>;

/**
 * Use case: przepisy dla admina (wszystkie statusy) z makro na porcję i flagą archiwalnego
 * produktu.
 */
export class ListRecipesForAdmin {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: ListRecipesForAdminInput = {}): Promise<AdminRecipeSummaryDto[]> {
    const input = listRecipesForAdminInput.parse(rawInput);
    const [recipes, groups] = await Promise.all([
      this.recipes.findAll({
        query: input.query || undefined,
        status: input.status,
        groupId: input.groupId as RecipeGroupId | undefined,
      }),
      this.groups.findAll(),
    ]);
    const products = await loadProductsFor(recipes, this.products);
    return recipes.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      status: recipe.status,
      // `findAll` zwraca grupy po nazwie, więc filtr zachowuje tę kolejność.
      groups: groups
        .filter((g) => recipe.groupIds.includes(g.id))
        .map((g) => ({ id: g.id, name: g.name })),
      imageUrl: recipe.imageUrl,
      totalTimeMinutes: recipe.totalTimeMinutes,
      nutritionPerServing: {
        ...scaleRecipe(recipe, recipe.baseServings, products).nutritionPerServing,
      },
      ingredientCount: recipe.allIngredients().length,
      hasArchivedProduct: recipe
        .referencedProductIds()
        .some((id) => products.get(id)?.status === "ARCHIVED"),
    }));
  }
}

export const getRecipeFormInput = z.object({
  /** Brak = formularz nowego przepisu. */
  recipeId: z.uuid().optional(),
});
export type GetRecipeFormInput = z.input<typeof getRecipeFormInput>;

/**
 * Use case: dane formularza przepisu: zapisany przepis oraz opcje wyboru: grupy, produkty i próg
 * ostrzeżenia kcal zamienników (podgląd liczy formularz przez `@sano/core/preview`).
 * Produkty to opublikowane plus te, których przepis już używa (archiwalne zostają w swoim
 * wierszu, ale `selectable: false`). Braki do publikacji obejmują produkty do wymiany.
 */
export class GetRecipeForm {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
    private readonly settings: SettingsRepository,
  ) {}

  async execute(rawInput: GetRecipeFormInput = {}): Promise<RecipeFormDto> {
    const input = getRecipeFormInput.parse(rawInput);
    const [recipe, groups, published, settings] = await Promise.all([
      input.recipeId ? this.recipes.findById(input.recipeId as RecipeId) : null,
      this.groups.findAll(),
      this.products.findAll({ status: "PUBLISHED" }),
      this.settings.get(),
    ]);
    if (input.recipeId && !recipe) throw new NotFoundError("Przepis", input.recipeId);

    const used = recipe ? await loadProductsFor([recipe], this.products) : new Map();
    const options = new Map<ProductId, Product>([
      ...published.map((p) => [p.id, p] as const),
      ...used,
    ]);
    return {
      recipe: recipe ? toRecipeEditDto(recipe, [...used.values()]) : null,
      groups: groups.map((g) => ({ id: g.id, name: g.name })),
      products: [...options.values()]
        .sort((a, b) => a.name.localeCompare(b.name, "pl"))
        .map(toProductOption),
      substituteKcalTolerancePercent: settings.substituteKcalTolerancePercent,
    };
  }
}

function toProductOption(product: Product): RecipeProductOptionDto {
  return {
    id: product.id,
    name: product.name,
    status: product.status,
    selectable: product.isAvailableForNewRecipes(),
    nutritionPer100g: { ...product.nutritionPer100g },
    measures: product.measures.map((m) => ({ id: m.id, name: m.name, grams: m.grams.value })),
  };
}

function toRecipeEditDto(recipe: Recipe, products: readonly Product[]): RecipeEditDto {
  const publicationIssues =
    recipe.status === "DRAFT" ? recipePublicationIssues(recipe, products) : [];
  // Odwołania w krokach z aktualnymi nazwami produktów i sekcji (zmiana nazwy w katalogu nie psuje kroków).
  const ctx = markupContext(markupParts(recipe.ingredients, recipe.sections), products);
  const toMarkup = (steps: readonly string[], part: number) =>
    steps.map((step) => stepToMarkup(step, part, ctx));
  return {
    id: recipe.id,
    name: recipe.name,
    status: recipe.status,
    version: recipe.version!, // przepis z bazy zawsze ma wersję
    groupIds: [...recipe.groupIds],
    imageUrl: recipe.imageUrl,
    prepTimeMinutes: recipe.prepTimeMinutes,
    totalTimeMinutes: recipe.totalTimeMinutes,
    baseServings: recipe.baseServings.value,
    ingredients: recipe.ingredients.map(toIngredientEditDto),
    steps: toMarkup(recipe.steps, 0),
    sections: recipe.sections.map((section, index) => ({
      name: section.name,
      ingredients: section.ingredients.map(toIngredientEditDto),
      steps: toMarkup(section.steps, index + 1),
    })),
    tips: [...recipe.tips],
    publicationIssues,
    can: {
      edit: recipe.isEditable(),
      delete: recipe.canBeDeleted(),
      publish: recipe.status === "DRAFT" && publicationIssues.length === 0,
      archive: recipe.canBeArchived(),
    },
  };
}

function toIngredientEditDto(ingredient: RecipeIngredient): RecipeIngredientEditDto {
  return {
    productId: ingredient.productId,
    grams: ingredient.grams.value,
    measureId: ingredient.measureId,
    substitutes: ingredient.substitutes.map((substitute) => ({
      productId: substitute.productId,
      grams: substitute.grams.value,
      measureId: substitute.measureId,
    })),
  };
}
