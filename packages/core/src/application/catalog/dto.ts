import type { NutritionValues, ProductStatus } from "@sano/domain";

/** DTO katalogu produktów dla admina: zwykłe obiekty, bez klas domenowych i bez zaokrągleń. */

export type { ProductStatus };

export interface ProductSummaryDto {
  id: string;
  name: string;
  status: ProductStatus;
  nutritionPer100g: NutritionValues;
  measures: { name: string; grams: number }[];
  /** W ilu przepisach produkt jest składnikiem lub zamiennikiem. */
  usageCount: number;
}

export interface ProductMeasureDto {
  id: string;
  /** Pozycja słownika miar. */
  unitId: string;
  name: string;
  grams: number;
  /** W ilu przepisach użyto tej miary (usunięcie zostawi tam same gramy). */
  usageCount: number;
}

export interface ProductUsageDto {
  recipeId: string;
  recipeName: string;
  asIngredient: boolean;
  asSubstitute: boolean;
}

/** Wynik porównania wpisanych kcal z wyliczonymi z makro (4/9/4) przy progu z ustawień. */
export interface KcalCheckDto {
  expectedKcal: number;
  /** Wpisane minus wyliczone. */
  difference: number;
  /** Ułamek (0,2 = 20%); `null`, gdy wyliczone kcal to 0, a wpisane nie. */
  deviation: number | null;
  consistent: boolean;
  tolerancePercent: number;
}

export interface ProductDetailsDto {
  id: string;
  name: string;
  status: ProductStatus;
  nutritionPer100g: NutritionValues;
  measures: ProductMeasureDto[];
  usages: ProductUsageDto[];
  kcalCheck: KcalCheckDto;
  /** Dozwolone operacje wg reguł domeny, żeby UI nie powielało reguł statusu. */
  can: { edit: boolean; delete: boolean; publish: boolean; archive: boolean };
}

export interface MeasureUnitDto {
  id: string;
  name: string;
  /** W ilu produktach użyto miary (używanej nie można usunąć). */
  productCount: number;
}
