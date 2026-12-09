import type { NutritionValues, ProductStatus, RecipeStatus } from "@sano/domain";

/** DTO zwracane do UI: zwykłe obiekty, bez klas domenowych i bez zaokrągleń. */

export interface RecipeSummaryDto {
  id: string;
  name: string;
  /** Grupy przepisu po nazwie (co najmniej jedna). */
  groups: { id: string; name: string }[];
  imageUrl?: string;
  totalTimeMinutes: number;
  nutritionPerServing: NutritionValues;
}

/** Ilość produktu przeliczona na wybraną liczbę porcji. */
export interface AmountDto {
  productName: string;
  grams: number;
  measure?: { name: string; quantity: number };
  nutritionPer100g: NutritionValues;
}

export interface RecipeIngredientDto extends AmountDto {
  ingredientId: string;
  /** Zamienniki do podglądu, przeliczone tak samo jak składnik. Nie wchodzą do makro przepisu. */
  substitutes: AmountDto[];
}

export interface RecipeDetailsDto {
  id: string;
  name: string;
  /** Nazwy grup przepisu, po nazwie. */
  groupNames: string[];
  imageUrl?: string;
  prepTimeMinutes: number;
  totalTimeMinutes: number;
  baseServings: number;
  servings: number;
  nutritionPerServing: NutritionValues;
  ingredients: RecipeIngredientDto[];
  steps: string[];
  tips: string[];
}

export interface RecipeGroupDto {
  id: string;
  name: string;
  /** Ile przepisów jest w grupie (niepustej nie można usunąć). */
  recipeCount: number;
}

export type { RecipeStatus };

/** Przepis na liście w adminie (wszystkie statusy). */
export interface AdminRecipeSummaryDto extends RecipeSummaryDto {
  status: RecipeStatus;
  ingredientCount: number;
  /** Czy przepis używa zarchiwizowanego produktu (składnik albo zamiennik) do wymiany. */
  hasArchivedProduct: boolean;
}

/** Porównanie kcal zamiennika (w jego gramach) z kcal składnika przy progu z ustawień (`@sano/core/preview`). */
export interface SubstituteKcalDto {
  ingredientKcal: number;
  substituteKcal: number;
  /** Ułamek (0,2 = 20%); `null`, gdy składnik ma 0 kcal, a zamiennik nie. */
  deviation: number | null;
  similar: boolean;
  tolerancePercent: number;
}

export interface RecipeSubstituteEditDto {
  productId: string;
  grams: number;
  measureId?: string;
}

export interface RecipeIngredientEditDto {
  productId: string;
  grams: number;
  measureId?: string;
  substitutes: RecipeSubstituteEditDto[];
}

/**
 * Zapisany przepis do formularza admina. Makro na porcję i ostrzeżenia kcal zamienników liczy
 * formularz na bieżąco (`@sano/core/preview`, reguły domeny).
 */
export interface RecipeEditDto {
  id: string;
  name: string;
  status: RecipeStatus;
  /** Wersja do kontroli równoległych zapisów: formularz odsyła ją przy zapisie. */
  version: string;
  groupIds: string[];
  /** Adres zdjęcia (pełna wersja), zmieniany osobnym formularzem, nie zapisem przepisu. */
  imageUrl?: string;
  prepTimeMinutes: number;
  totalTimeMinutes: number;
  baseServings: number;
  ingredients: RecipeIngredientEditDto[];
  steps: string[];
  tips: string[];
  /** Czego brakuje do publikacji, także produkty do wymiany (pusta = gotowy). */
  publicationIssues: string[];
  /** Dozwolone operacje wg reguł domeny, żeby UI nie powielało reguł statusu. */
  can: { edit: boolean; delete: boolean; publish: boolean; archive: boolean };
}

/** Produkt do wyboru w formularzu przepisu. */
export interface RecipeProductOptionDto {
  id: string;
  name: string;
  status: ProductStatus;
  /**
   * Czy można go wybrać w nowym wierszu (tylko opublikowany). Archiwalny lub szkic jest na liście
   * tylko wtedy, gdy przepis już go ma: zostaje w swoim wierszu, ale nie da się go dodać na nowo.
   */
  selectable: boolean;
  nutritionPer100g: NutritionValues;
  measures: { id: string; name: string; grams: number }[];
}

export interface RecipeFormDto {
  /** `null` dla nowego przepisu. */
  recipe: RecipeEditDto | null;
  groups: { id: string; name: string }[];
  /** Po nazwie. */
  products: RecipeProductOptionDto[];
  /** Próg ostrzeżenia kcal zamiennika z ustawień, w procentach. */
  substituteKcalTolerancePercent: number;
}
