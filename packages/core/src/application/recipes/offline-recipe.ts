import {
  Grams,
  MAX_SERVINGS,
  Nutrition,
  Product,
  Recipe,
  Servings,
  type HouseholdMeasureId,
  type IngredientSubstituteId,
  type MeasureUnitId,
  type NutritionValues,
  type ProductId,
  type ProductStatus,
  type RecipeGroupId,
  type RecipeId,
  type RecipeIngredient,
  type RecipeIngredientId,
  type RecipeSectionId,
  type RecipeStatus,
} from "@sano/domain";
import type { RecipeDetailsDto } from "./dto";
import { toRecipeDetailsDto } from "./recipe-details-dto";

/**
 * Przepis w migawce offline (ADR 011): dane przepisu i jego produktów jako zwykły JSON, z których
 * urządzenie bez sieci liczy ekran przepisu na dowolną liczbę porcji tymi samymi regułami domeny
 * co serwer. Gramatury dla bazowej liczby porcji, jak w bazie.
 */
export interface OfflineRecipeDto {
  recipe: OfflineRecipeDataDto;
  products: OfflineProductDto[];
  /** Nazwy grup przepisu, po nazwie (jak na ekranie przepisu). */
  groupNames: string[];
}

export interface OfflineAmountDataDto {
  id: string;
  productId: string;
  grams: number;
  measureId?: string;
}

export interface OfflineIngredientDataDto extends OfflineAmountDataDto {
  substitutes: OfflineAmountDataDto[];
}

export interface OfflineRecipeDataDto {
  id: string;
  status: RecipeStatus;
  name: string;
  groupIds: string[];
  /** Widok offline go nie pokazuje (P12); zostaje pod zapisywanie miniatur w SW (ADR 011, alternatywy). */
  imageUrl?: string;
  prepTimeMinutes: number;
  totalTimeMinutes: number;
  baseServings: number;
  ingredients: OfflineIngredientDataDto[];
  steps: string[];
  sections: {
    id: string;
    name: string;
    ingredients: OfflineIngredientDataDto[];
    steps: string[];
  }[];
  tips: string[];
}

export interface OfflineProductDto {
  id: string;
  name: string;
  status: ProductStatus;
  nutritionPer100g: NutritionValues;
  measures: { id: string; unitId: string; name: string; grams: number }[];
}

/** Przepis z produktami → dane do migawki (serwer). */
export function toOfflineRecipeDto(
  recipe: Recipe,
  products: ReadonlyMap<ProductId, Product>,
  groupNames: readonly string[],
): OfflineRecipeDto {
  const used = new Set(recipe.referencedProductIds());
  return {
    recipe: {
      id: recipe.id,
      status: recipe.status,
      name: recipe.name,
      groupIds: [...recipe.groupIds],
      imageUrl: recipe.imageUrl,
      prepTimeMinutes: recipe.prepTimeMinutes,
      totalTimeMinutes: recipe.totalTimeMinutes,
      baseServings: recipe.baseServings.value,
      ingredients: recipe.ingredients.map(toIngredientData),
      steps: [...recipe.steps],
      sections: recipe.sections.map((section) => ({
        id: section.id,
        name: section.name,
        ingredients: section.ingredients.map(toIngredientData),
        steps: [...section.steps],
      })),
      tips: [...recipe.tips],
    },
    products: [...products.values()]
      .filter((product) => used.has(product.id))
      .map((product) => ({
        id: product.id,
        name: product.name,
        status: product.status,
        nutritionPer100g: { ...product.nutritionPer100g },
        measures: product.measures.map((m) => ({
          id: m.id,
          unitId: m.unitId,
          name: m.name,
          grams: m.grams.value,
        })),
      })),
    groupNames: [...groupNames],
  };
}

function toIngredientData(ingredient: RecipeIngredient): OfflineIngredientDataDto {
  return {
    id: ingredient.id,
    productId: ingredient.productId,
    grams: ingredient.grams.value,
    measureId: ingredient.measureId,
    substitutes: ingredient.substitutes.map((s) => ({
      id: s.id,
      productId: s.productId,
      grams: s.grams.value,
      measureId: s.measureId,
    })),
  };
}

/**
 * Ekran przepisu z migawki na wybraną liczbę porcji (urządzenie bez sieci). Liczba porcji poza
 * zakresem albo niecałkowita: porcje bazowe, jak zły `?porcje=` online. Bez zdjęcia (P12).
 */
export function offlineRecipeDetails(dto: OfflineRecipeDto, servings?: number): RecipeDetailsDto {
  const recipe = restoreRecipe(dto.recipe);
  const products = new Map(dto.products.map((p) => [p.id as ProductId, restoreProduct(p)]));
  const chosen =
    servings !== undefined &&
    Number.isInteger(servings) &&
    servings >= 1 &&
    servings <= MAX_SERVINGS
      ? Servings.of(servings)
      : recipe.baseServings;
  // Bez zdjęć offline (ADR 011, P12): grafika zastępcza zamiast zdjęcia, którego nie ma w pamięci.
  return { ...toRecipeDetailsDto(recipe, chosen, products, dto.groupNames), imageUrl: undefined };
}

function restoreRecipe(data: OfflineRecipeDataDto): Recipe {
  const ingredient = (line: OfflineIngredientDataDto): RecipeIngredient => ({
    id: line.id as RecipeIngredientId,
    productId: line.productId as ProductId,
    grams: Grams.of(line.grams),
    measureId: line.measureId as HouseholdMeasureId | undefined,
    substitutes: line.substitutes.map((s) => ({
      id: s.id as IngredientSubstituteId,
      productId: s.productId as ProductId,
      grams: Grams.of(s.grams),
      measureId: s.measureId as HouseholdMeasureId | undefined,
    })),
  });
  return Recipe.restore({
    id: data.id as RecipeId,
    status: data.status,
    name: data.name,
    groupIds: data.groupIds as RecipeGroupId[],
    imageUrl: data.imageUrl,
    prepTimeMinutes: data.prepTimeMinutes,
    totalTimeMinutes: data.totalTimeMinutes,
    baseServings: Servings.of(data.baseServings),
    ingredients: data.ingredients.map(ingredient),
    steps: data.steps,
    sections: data.sections.map((section) => ({
      id: section.id as RecipeSectionId,
      name: section.name,
      ingredients: section.ingredients.map(ingredient),
      steps: section.steps,
    })),
    tips: data.tips,
  });
}

function restoreProduct(data: OfflineProductDto): Product {
  return Product.restore({
    id: data.id as ProductId,
    name: data.name,
    status: data.status,
    nutritionPer100g: Nutrition.of(data.nutritionPer100g),
    measures: data.measures.map((m) => ({
      id: m.id as HouseholdMeasureId,
      unitId: m.unitId as MeasureUnitId,
      name: m.name,
      grams: Grams.of(m.grams),
    })),
  });
}
