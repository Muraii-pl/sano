import {
  MAX_SERVINGS,
  Servings,
  type ProductRepository,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeRepository,
} from "@sano/domain";
import { z } from "zod";
import { NotFoundError } from "../errors";
import type { RecipeDetailsDto } from "./dto";
import { loadProductsFor } from "./product-lookup";
import { toRecipeDetailsDto } from "./recipe-details-dto";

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
    // `findAll` zwraca grupy po nazwie, więc filtr zachowuje tę kolejność.
    const groupNames = groups.filter((g) => recipe.groupIds.includes(g.id)).map((g) => g.name);
    return toRecipeDetailsDto(recipe, servings, products, groupNames);
  }
}
