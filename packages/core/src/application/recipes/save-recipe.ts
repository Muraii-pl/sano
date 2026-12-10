import { randomUUID } from "node:crypto";
import {
  Grams,
  Recipe,
  Servings,
  checkRecipeProducts,
  checkStepReferences,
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
import { markupContext, markupParts, markupToStep } from "./step-markup";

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
    const details = await toDetails(input, this.products);
    const recipe = Recipe.draft(randomUUID() as RecipeId, details);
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
    const updated = recipe.update(await toDetails(input, this.products));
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
 * każdym zapisie. Odwołania w krokach (`{Oliwa z oliwek: 5 g}`) zamieniają się na znaczniki
 * domeny z id produktu i nowym id sekcji (`step-markup.ts`), a ich reguły (ilość, suma) sprawdza
 * `checkStepReferences`: błędy trafiają do pól kroków, zanim `Recipe.create` rzuci ogólny wyjątek.
 */
async function toDetails(
  input: RecipeFormOutput,
  productRepository: ProductRepository,
): Promise<RecipeDetails> {
  const sections = input.sections.map((section) => ({
    id: randomUUID() as RecipeSectionId,
    name: section.name,
    ingredients: toIngredients(section.ingredients),
    steps: section.steps,
  }));
  const ingredients = toIngredients(input.ingredients);
  const products = await productRepository.findByIds([
    ...new Set(
      [ingredients, ...sections.map((s) => s.ingredients)]
        .flat()
        .flatMap((i) => [i.productId, ...i.substitutes.map((s) => s.productId)]),
    ),
  ]);
  const ctx = markupContext(markupParts(ingredients, sections), products);
  const errors: Record<string, string> = {};
  const convert = (steps: readonly string[], part: number, basePath: string) =>
    steps.map((step, index) => {
      const result = markupToStep(step, part, ctx);
      if (result.ok) return result.text;
      errors[`${basePath}.${index}`] = result.error;
      return step;
    });

  const details: RecipeDetails = {
    name: input.name,
    groupIds: input.groupIds as RecipeGroupId[],
    prepTimeMinutes: input.prepTimeMinutes,
    totalTimeMinutes: input.totalTimeMinutes,
    baseServings: Servings.of(input.baseServings),
    steps: convert(input.steps, 0, "steps"),
    tips: input.tips,
    ingredients,
    sections: sections.map((section, index) => ({
      ...section,
      steps: convert(section.steps, index + 1, `sections.${index}.steps`),
    })),
  };
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);

  const names = new Map<string, string>(products.map((p) => [p.id, p.name]));
  for (const issue of checkStepReferences(details, (id) => names.get(id))) {
    errors[issue.path] ??= issue.message;
  }
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);
  return details;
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
