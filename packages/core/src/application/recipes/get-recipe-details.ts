import {
  MAX_SERVINGS,
  Servings,
  scaleRecipe,
  type ProductRepository,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeRepository,
  type ScaledAmount,
  type ScaledIngredient,
} from "@sano/domain";
import { z } from "zod";
import { NotFoundError } from "../errors";
import type { AmountDto, RecipeDetailsDto, RecipeIngredientDto } from "./dto";
import { loadProductsFor } from "./product-lookup";

export const getRecipeDetailsInput = z.object({
  recipeId: z.uuid(),
  /** Brak = bazowa liczba porcji przepisu. */
  servings: z.coerce.number().int().min(1).max(MAX_SERVINGS).optional(),
});
export type GetRecipeDetailsInput = z.input<typeof getRecipeDetailsInput>;

/**
 * Use case aplikacji: szczegóły przepisu przeliczone na wybraną liczbę porcji. Szkic jest „nie
 * istnieje” (nie może wyciec pod zgadniętym adresem); archiwalny się otwiera (stare plany dni).
 */
export class GetRecipeDetails {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: GetRecipeDetailsInput): Promise<RecipeDetailsDto> {
    const input = getRecipeDetailsInput.parse(rawInput);
    const recipe = await this.recipes.findById(input.recipeId as RecipeId);
    if (!recipe || !recipe.isViewableInApp()) throw new NotFoundError("Przepis", input.recipeId);

    const [products, groups] = await Promise.all([
      loadProductsFor([recipe], this.products),
      this.groups.findAll(),
    ]);
    const servings = input.servings ? Servings.of(input.servings) : recipe.baseServings;
    const scaled = scaleRecipe(recipe, servings, products);

    return {
      id: recipe.id,
      name: recipe.name,
      // `findAll` zwraca grupy po nazwie, więc filtr zachowuje tę kolejność.
      groupNames: groups.filter((g) => recipe.groupIds.includes(g.id)).map((g) => g.name),
      imageUrl: recipe.imageUrl,
      prepTimeMinutes: recipe.prepTimeMinutes,
      totalTimeMinutes: recipe.totalTimeMinutes,
      baseServings: recipe.baseServings.value,
      servings: servings.value,
      nutritionPerServing: { ...scaled.nutritionPerServing },
      steps: [...recipe.steps],
      tips: [...recipe.tips],
      ingredients: scaled.ingredients.map(toIngredientDto),
      sections: scaled.sections.map((section) => ({
        sectionId: section.sectionId,
        name: section.name,
        ingredients: section.ingredients.map(toIngredientDto),
        steps: [...section.steps],
      })),
    };
  }
}

function toIngredientDto(line: ScaledIngredient): RecipeIngredientDto {
  return {
    ingredientId: line.ingredientId,
    ...toAmountDto(line),
    substitutes: line.substitutes.map(toAmountDto),
  };
}

function toAmountDto(amount: ScaledAmount): AmountDto {
  return {
    productName: amount.product.name,
    grams: amount.grams.value,
    measure:
      amount.measure && amount.measureQuantity !== undefined
        ? { name: amount.measure.name, quantity: amount.measureQuantity }
        : undefined,
    nutritionPer100g: { ...amount.product.nutritionPer100g },
  };
}
