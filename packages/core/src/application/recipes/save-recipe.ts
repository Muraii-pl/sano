import { randomUUID } from "node:crypto";
import {
  Grams,
  Recipe,
  Servings,
  checkRecipeProducts,
  type HouseholdMeasureId,
  type IngredientSubstituteId,
  type ProductId,
  type ProductRepository,
  type RecipeDetails,
  type RecipeGroupId,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeIngredientId,
  type RecipeRepository,
  type RecipeSectionId,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import { recipeDetailsInput, type RecipeDetailsInput } from "./recipe-input";

/** Use case: nowy przepis. Zawsze powstaje jako szkic (może być niepełny), w aplikacji po publikacji. */
export class CreateRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: RecipeDetailsInput): Promise<{ id: string }> {
    const input = recipeDetailsInput.parse(rawInput);
    await assertGroupsExist(this.groups, input.groupIds);
    const recipe = Recipe.draft(randomUUID() as RecipeId, toDetails(input));
    await assertProductsAllowed(this.products, recipe);
    await this.recipes.save(recipe);
    return { id: recipe.id };
  }
}

export const updateRecipeInput = recipeDetailsInput.and(
  z.object({
    recipeId: z.uuid(),
    /** Wersja przepisu, którą formularz wczytał (`RecipeEditDto.version`). */
    version: z.iso.datetime(),
  }),
);
export type UpdateRecipeInput = z.input<typeof updateRecipeInput>;

/**
 * Use case: edycja przepisu. Domena dopuszcza szkic i opublikowany (ten musi zostać pełny).
 * Produkty, które przepis już miał, mogą zostać w swojej roli, nawet jeśli w międzyczasie je
 * zarchiwizowano (patrz `checkRecipeProducts`).
 */
export class UpdateRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: UpdateRecipeInput): Promise<void> {
    const input = updateRecipeInput.parse(rawInput);
    const recipe = await this.recipes.findById(input.recipeId as RecipeId);
    if (!recipe) throw new NotFoundError("Przepis", input.recipeId);
    // Formularz z innej (starszej) wersji: zapis cofnąłby nowsze zmiany. To samo sprawdza zapis
    // w bazie (wyścig między odczytem a zapisem), tutaj tylko wcześniej i z tym samym komunikatem.
    if (recipe.version !== input.version) throw changedMeanwhile();
    await assertGroupsExist(this.groups, input.groupIds);
    const updated = recipe.update(toDetails(input));
    await assertProductsAllowed(this.products, updated, recipe);
    await this.recipes.save(updated, { status: recipe.status, version: input.version });
  }
}

function changedMeanwhile(): ConflictError {
  return new ConflictError(
    "Przepis zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę: niezapisane zmiany trzeba będzie wprowadzić ponownie.",
  );
}

async function assertGroupsExist(
  groups: RecipeGroupRepository,
  groupIds: readonly string[],
): Promise<void> {
  const existing = new Set<string>((await groups.findAll()).map((g) => g.id));
  if (groupIds.some((id) => !existing.has(id))) {
    throw new ValidationError({
      groupIds: "Wybrana grupa nie istnieje (mogła zostać usunięta). Odśwież stronę.",
    });
  }
}

async function assertProductsAllowed(
  products: ProductRepository,
  recipe: Recipe,
  previous?: Recipe,
): Promise<void> {
  const found = await products.findByIds(recipe.referencedProductIds());
  const issues = checkRecipeProducts(recipe, found, previous);
  if (issues.length > 0) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of issues) fieldErrors[issue.path] ??= issue.message;
    throw new ValidationError(fieldErrors);
  }
}

type RecipeFormOutput = z.output<typeof recipeDetailsInput>;

/**
 * Wejście formularza → szczegóły domeny. Sekcje, składniki i zamienniki dostają nowe id przy
 * każdym zapisie.
 */
function toDetails(input: RecipeFormOutput): RecipeDetails {
  return {
    name: input.name,
    groupIds: input.groupIds as RecipeGroupId[],
    prepTimeMinutes: input.prepTimeMinutes,
    totalTimeMinutes: input.totalTimeMinutes,
    baseServings: Servings.of(input.baseServings),
    steps: input.steps,
    tips: input.tips,
    ingredients: toIngredients(input.ingredients),
    sections: input.sections.map((section) => ({
      id: randomUUID() as RecipeSectionId,
      name: section.name,
      ingredients: toIngredients(section.ingredients),
      steps: section.steps,
    })),
  };
}

function toIngredients(ingredients: RecipeFormOutput["ingredients"]): RecipeDetails["ingredients"] {
  return ingredients.map((ingredient) => ({
    id: randomUUID() as RecipeIngredientId,
    productId: ingredient.productId as ProductId,
    grams: Grams.of(ingredient.grams),
    measureId: ingredient.measureId as HouseholdMeasureId | undefined,
    substitutes: ingredient.substitutes.map((substitute) => ({
      id: randomUUID() as IngredientSubstituteId,
      productId: substitute.productId as ProductId,
      grams: Grams.of(substitute.grams),
      measureId: substitute.measureId as HouseholdMeasureId | undefined,
    })),
  }));
}
