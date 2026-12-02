import {
  LISTED_RECIPE_STATUS,
  scaleRecipe,
  type ProductRepository,
  type RecipeGroupId,
  type RecipeGroupRepository,
  type RecipeRepository,
} from "@sano/domain";
import { z } from "zod";
import type { RecipeSummaryDto } from "./dto";
import { loadProductsFor } from "./product-lookup";

export const listRecipesInput = z.object({
  groupId: z.uuid().optional(),
  /** Fragment nazwy (wybór przepisu dla posiłku). */
  query: z.string().trim().max(100).optional(),
});
export type ListRecipesInput = z.input<typeof listRecipesInput>;

/**
 * Use case aplikacji: opublikowane przepisy (wszystkie albo z jednej grupy, np. do „Zmień przepis”)
 * z makro na porcję, po nazwie. Szkice i archiwalne nie trafiają na listy. Admin: `ListRecipesForAdmin`.
 */
export class ListRecipes {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: ListRecipesInput = {}): Promise<RecipeSummaryDto[]> {
    const input = listRecipesInput.parse(rawInput);
    const [recipes, groups] = await Promise.all([
      this.recipes.findAll({
        status: LISTED_RECIPE_STATUS,
        groupId: input.groupId as RecipeGroupId | undefined,
        query: input.query || undefined,
      }),
      this.groups.findAll(),
    ]);
    const products = await loadProductsFor(recipes, this.products);
    return recipes.map((recipe) => {
      const scaled = scaleRecipe(recipe, recipe.baseServings, products);
      return {
        id: recipe.id,
        name: recipe.name,
        // `findAll` zwraca grupy po nazwie, więc filtr zachowuje tę kolejność.
        groups: groups
          .filter((g) => recipe.groupIds.includes(g.id))
          .map((g) => ({ id: g.id, name: g.name })),
        imageUrl: recipe.imageUrl,
        totalTimeMinutes: recipe.totalTimeMinutes,
        nutritionPerServing: { ...scaled.nutritionPerServing },
      };
    });
  }
}
