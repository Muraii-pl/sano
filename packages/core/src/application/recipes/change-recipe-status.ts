import {
  DomainError,
  invariant,
  recipePublicationIssues,
  type ProductRepository,
  type Recipe,
  type RecipeId,
  type RecipeRepository,
} from "@sano/domain";
import { NotFoundError } from "../errors";
import type { RecipeImageStore } from "../recipe-images";
import { removeRecipeImageQuietly } from "./change-recipe-image";
import { recipeIdInput, type RecipeIdInput } from "./recipe-input";

async function load(recipes: RecipeRepository, rawInput: RecipeIdInput): Promise<Recipe> {
  const id = recipeIdInput.parse(rawInput).recipeId as RecipeId;
  const recipe = await recipes.findById(id);
  if (!recipe) throw new NotFoundError("Przepis", id);
  return recipe;
}

/**
 * Use case: szkic → opublikowany. Wymaga pełnej treści i samych opublikowanych produktów
 * (`recipePublicationIssues`). Zapisuje tylko status: treść zapisuje formularz, a zapis całego
 * agregatu nadpisałby równoległą edycję.
 */
export class PublishRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(input: RecipeIdInput): Promise<void> {
    const recipe = await load(this.recipes, input);
    const products = await this.products.findByIds(recipe.referencedProductIds());
    const issues = recipePublicationIssues(recipe, products);
    if (issues.length > 0) {
      throw new DomainError(
        // Mała litera tylko na początku braku: nazwy produktów zostają, jak są.
        `Nie można opublikować przepisu „${recipe.name}”: ${issues
          .map((issue) => issue.charAt(0).toLowerCase() + issue.slice(1))
          .join("; ")}`,
      );
    }
    const published = recipe.publish(); // pełne reguły zapisu (`Recipe.create`)
    await this.recipes.changeStatus(recipe.id, recipe.status, published.status);
  }
}

/**
 * Use case: opublikowany → archiwalny. Znika z list w aplikacji, ale otwiera się pod bezpośrednim
 * adresem (stare plany dni). Bez powrotu i bez edycji.
 */
export class ArchiveRecipe {
  constructor(private readonly recipes: RecipeRepository) {}

  async execute(input: RecipeIdInput): Promise<void> {
    const recipe = await load(this.recipes, input);
    const archived = recipe.archive();
    await this.recipes.changeStatus(recipe.id, recipe.status, archived.status);
  }
}

/**
 * Use case: usunięcie przepisu. Domena dopuszcza tylko szkic (nie był widoczny w aplikacji).
 * Pliki zdjęcia usuwa po usunięciu przepisu (przy błędzie zostaje osierocony plik, ADR 008).
 */
export class DeleteRecipe {
  constructor(
    private readonly recipes: RecipeRepository,
    private readonly images: RecipeImageStore,
  ) {}

  async execute(input: RecipeIdInput): Promise<void> {
    const recipe = await load(this.recipes, input);
    invariant(
      recipe.canBeDeleted(),
      `Nie można usunąć przepisu „${recipe.name}”: usunąć można tylko szkic, opublikowany zarchiwizuj`,
    );
    await this.recipes.delete(recipe.id, recipe.status);
    await removeRecipeImageQuietly(this.images, recipe.imageUrl);
  }
}
