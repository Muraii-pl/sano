import {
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
});
export type ListRecipesInput = z.input<typeof listRecipesInput>;

/** Use case: lista przepisów (opcjonalnie z jednej grupy) z makro na porcję. */
export class ListRecipes {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: ListRecipesInput = {}): Promise<RecipeSummaryDto[]> {
    const input = listRecipesInput.parse(rawInput);
    const [recipes, groups] = await Promise.all([
      this.recipes.findAll({ groupId: input.groupId as RecipeGroupId | undefined }),
      this.groups.findAll(),
    ]);
    const products = await loadProductsFor(recipes, this.products);
    const groupNames = new Map(groups.map((g) => [g.id, g.name]));
    // Kolejność grup z admina (`findAll` zwraca je w kolejności wyświetlania); w grupie po nazwie
    // (repozytorium sortuje przepisy po nazwie, a sort jest stabilny).
    const groupOrder = new Map(groups.map((g, index) => [g.id, index]));
    const ordered = [...recipes].sort(
      (a, b) => (groupOrder.get(a.groupId) ?? Infinity) - (groupOrder.get(b.groupId) ?? Infinity),
    );

    return ordered.map((recipe) => {
      const scaled = scaleRecipe(recipe, recipe.baseServings, products);
      return {
        id: recipe.id,
        name: recipe.name,
        groupId: recipe.groupId,
        groupName: groupNames.get(recipe.groupId) ?? "",
        imageUrl: recipe.imageUrl,
        totalTimeMinutes: recipe.totalTimeMinutes,
        nutritionPerServing: { ...scaled.nutritionPerServing },
      };
    });
  }
}
