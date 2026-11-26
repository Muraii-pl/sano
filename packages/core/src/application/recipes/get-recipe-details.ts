import {
  MAX_SERVINGS,
  Servings,
  scaleRecipe,
  type IngredientSubstituteId,
  type ProductRepository,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeIngredientId,
  type RecipeRepository,
} from "@sano/domain";
import { z } from "zod";
import { NotFoundError } from "../errors";
import type { RecipeDetailsDto } from "./dto";
import { loadProductsFor, nameOf } from "./product-lookup";

export const getRecipeDetailsInput = z.object({
  recipeId: z.uuid(),
  /** Brak = bazowa liczba porcji przepisu. */
  servings: z.coerce.number().int().min(1).max(MAX_SERVINGS).optional(),
  /** Wybrane zamienniki: id składnika → id zamiennika. */
  substitutes: z.record(z.uuid(), z.uuid()).default({}),
});
export type GetRecipeDetailsInput = z.input<typeof getRecipeDetailsInput>;

/** Use case: szczegóły przepisu przeliczone na wybraną liczbę porcji i zamienniki. */
export class GetRecipeDetails {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: GetRecipeDetailsInput): Promise<RecipeDetailsDto> {
    const input = getRecipeDetailsInput.parse(rawInput);
    const recipe = await this.recipes.findById(input.recipeId as RecipeId);
    if (!recipe) throw new NotFoundError("Przepis", input.recipeId);

    const [products, groups] = await Promise.all([
      loadProductsFor([recipe], this.products),
      this.groups.findAll(),
    ]);
    const servings = input.servings ? Servings.of(input.servings) : recipe.baseServings;
    const selection = new Map(
      Object.entries(input.substitutes).map(([ingredientId, substituteId]) => [
        ingredientId as RecipeIngredientId,
        substituteId as IngredientSubstituteId,
      ]),
    );
    const scaled = scaleRecipe(recipe, servings, products, selection);
    const ratio = servings.ratioTo(recipe.baseServings);

    return {
      id: recipe.id,
      name: recipe.name,
      groupName: groups.find((g) => g.id === recipe.groupId)?.name ?? "",
      imageUrl: recipe.imageUrl,
      prepTimeMinutes: recipe.prepTimeMinutes,
      totalTimeMinutes: recipe.totalTimeMinutes,
      baseServings: recipe.baseServings.value,
      servings: servings.value,
      nutritionPerServing: { ...scaled.nutritionPerServing },
      steps: [...recipe.steps],
      tips: [...recipe.tips],
      ingredients: scaled.ingredients.map((line) => {
        const source = recipe.ingredients.find((i) => i.id === line.ingredientId);
        return {
          ingredientId: line.ingredientId,
          productName: line.product.name,
          grams: line.grams.value,
          measure:
            line.measure && line.measureQuantity !== undefined
              ? { name: line.measure.name, quantity: line.measureQuantity }
              : undefined,
          nutritionPer100g: { ...line.product.nutritionPer100g },
          isSubstitute: line.isSubstitute,
          substitutes: (source?.substitutes ?? []).map((s) => ({
            id: s.id,
            productName: nameOf(products, s.productId),
            grams: s.grams.multiply(ratio).value,
            nutritionPer100g: { ...products.get(s.productId)!.nutritionPer100g },
          })),
        };
      }),
    };
  }
}
