import {
  scaleRecipe,
  scaleRecipeSteps,
  type Product,
  type ProductId,
  type Recipe,
  type ScaledIngredient,
  type Servings,
} from "@sano/domain";
import { toAmountDto, toStepDto } from "./amount-dto";
import type { RecipeDetailsDto, RecipeIngredientDto } from "./dto";

/**
 * Przepis przeliczony na porcje → DTO ekranu przepisu. Wspólne dla odczytu z bazy
 * (`GetRecipeDetails`) i trybu offline (`@sano/core/offline`, ADR 011), więc bez zależności
 * serwerowych: ten sam przepis daje ten sam wynik online i offline.
 */
export function toRecipeDetailsDto(
  recipe: Recipe,
  servings: Servings,
  products: ReadonlyMap<ProductId, Product>,
  groupNames: readonly string[],
): RecipeDetailsDto {
  const scaled = scaleRecipe(recipe, servings, products);
  const steps = scaleRecipeSteps(recipe, servings, products);
  return {
    id: recipe.id,
    name: recipe.name,
    groupNames: [...groupNames],
    imageUrl: recipe.imageUrl,
    prepTimeMinutes: recipe.prepTimeMinutes,
    totalTimeMinutes: recipe.totalTimeMinutes,
    baseServings: recipe.baseServings.value,
    servings: servings.value,
    nutritionPerServing: { ...scaled.nutritionPerServing },
    steps: steps.steps.map(toStepDto),
    tips: [...recipe.tips],
    ingredients: scaled.ingredients.map(toIngredientDto),
    sections: scaled.sections.map((section, index) => ({
      sectionId: section.sectionId,
      name: section.name,
      ingredients: section.ingredients.map(toIngredientDto),
      steps: (steps.sections[index] ?? []).map(toStepDto),
    })),
  };
}

function toIngredientDto(line: ScaledIngredient): RecipeIngredientDto {
  return {
    ingredientId: line.ingredientId,
    ...toAmountDto(line),
    substitutes: line.substitutes.map(toAmountDto),
  };
}
