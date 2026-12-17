import { invariant } from "../shared/domain-error";
import { KCAL_PER_GRAM } from "./kcal-consistency";
import type { Grams } from "../shared/grams";
import type { HouseholdMeasureId, MeasureUnitId, ProductId } from "../shared/ids";
import type { Nutrition, NutritionValues } from "../shared/nutrition";

/** Miara domowa produktu: pozycja ze słownika z wagą dla tego produktu, np. „sztuka = 160 g”. */
export interface HouseholdMeasure {
  readonly id: HouseholdMeasureId;
  readonly unitId: MeasureUnitId;
  /** Nazwa ze słownika miar (do wyświetlania). */
  readonly name: string;
  readonly grams: Grams;
}

/**
 * Cykl życia produktu, tylko do przodu: szkic → opublikowany → archiwalny.
 * - Szkic: edytowalny, niedostępny w przepisach, jedyny, który można usunąć.
 * - Opublikowany: dostępny dla nowych przepisów i zamienników, już bez edycji.
 * - Archiwalny: niedostępny dla nowych przepisów, ale zostaje w istniejących. Bez edycji i bez powrotu.
 */
export const PRODUCT_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_NAME_MAX_LENGTH = 100;
/** Najwięcej kcal w 100 g: czysty tłuszcz (900). */
export const MAX_KCAL_PER_100G = KCAL_PER_GRAM.fat * 100;

/** Pola, które admin ustawia w formularzu (bez id i statusu). */
export interface ProductDetails {
  readonly name: string;
  /** Wartości odżywcze na 100 g. */
  readonly nutritionPer100g: Nutrition;
  readonly measures: readonly HouseholdMeasure[];
}

export interface ProductProps extends ProductDetails {
  readonly id: ProductId;
  readonly status: ProductStatus;
}

/** Produkt z katalogu (składnik bazowy). Niemutowalny: zmiany zwracają nowy obiekt. */
export class Product {
  private constructor(private readonly props: ProductProps) {}

  /** Produkt z pełnym sprawdzeniem niezmienników (nowe dane: tworzenie i edycja). */
  static create(props: ProductProps): Product {
    invariant(PRODUCT_STATUSES.includes(props.status), `Nieznany status: ${props.status}`);
    return new Product({ ...validDetails(props), id: props.id, status: props.status });
  }

  /**
   * Odtworzenie produktu zapisanego wcześniej (z bazy). Sprawdza tylko to, bez czego obiekt nie ma
   * sensu (znany status; nieujemne wartości pilnuje `Nutrition`, dodatnie wagi `Grams`), a nie
   * reguły formularza: zaostrzenie reguły albo ręczny wpis w bazie nie może wyłączyć listy
   * przepisów w web. Pełne reguły zadziałają przy następnej edycji (tylko szkic).
   */
  static restore(props: ProductProps): Product {
    invariant(PRODUCT_STATUSES.includes(props.status), `Nieznany status: ${props.status}`);
    return new Product(props);
  }

  /** Nowy produkt zawsze zaczyna jako szkic. */
  static draft(id: ProductId, details: ProductDetails): Product {
    return Product.create({ ...details, id, status: "DRAFT" });
  }

  get id(): ProductId {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get status(): ProductStatus {
    return this.props.status;
  }

  get nutritionPer100g(): Nutrition {
    return this.props.nutritionPer100g;
  }

  get measures(): readonly HouseholdMeasure[] {
    return this.props.measures;
  }

  /** Edytować można tylko szkic: opublikowany mógł już trafić do przepisów. */
  isEditable(): boolean {
    return this.props.status === "DRAFT";
  }

  /** Tylko szkic: opublikowany mógł trafić do przepisów, więc zamiast usuwania jest archiwizacja. */
  canBeDeleted(): boolean {
    return this.props.status === "DRAFT";
  }

  canBePublished(): boolean {
    return this.props.status === "DRAFT";
  }

  canBeArchived(): boolean {
    return this.props.status === "PUBLISHED";
  }

  /** Czy produkt można wybrać jako składnik lub zamiennik w nowym (lub edytowanym) przepisie. */
  isAvailableForNewRecipes(): boolean {
    return this.props.status === "PUBLISHED";
  }

  update(details: ProductDetails): Product {
    invariant(this.isEditable(), `Nie można edytować produktu „${this.name}”: nie jest szkicem`);
    return Product.create({ ...this.props, ...details });
  }

  publish(): Product {
    invariant(this.canBePublished(), `Opublikować można tylko szkic („${this.name}”)`);
    return new Product({ ...this.props, status: "PUBLISHED" });
  }

  archive(): Product {
    invariant(
      this.canBeArchived(),
      `Zarchiwizować można tylko opublikowany produkt („${this.name}”)`,
    );
    return new Product({ ...this.props, status: "ARCHIVED" });
  }

  measure(id: HouseholdMeasureId): HouseholdMeasure | undefined {
    return this.props.measures.find((m) => m.id === id);
  }

  nutritionFor(amount: Grams): Nutrition {
    return this.props.nutritionPer100g.forAmount(amount);
  }
}

/** Sprawdza niezmienniki pól formularza i zwraca je z przyciętymi nazwami. */
function validDetails(details: ProductDetails): ProductDetails {
  const name = details.name.trim();
  invariant(name.length > 0, "Nazwa produktu nie może być pusta");
  invariant(
    name.length <= PRODUCT_NAME_MAX_LENGTH,
    `Nazwa produktu może mieć najwyżej ${PRODUCT_NAME_MAX_LENGTH} znaków`,
  );
  assertPlausiblePer100g(details.nutritionPer100g);
  return {
    name,
    nutritionPer100g: details.nutritionPer100g,
    measures: validMeasures(details.measures),
  };
}

/** Tolerancja błędu zmiennoprzecinkowego przy sumie makro (np. 33,3 + 33,3 + 33,4). */
const SUM_EPSILON = 1e-9;

/**
 * Wartości na 100 g muszą być fizycznie możliwe: makro to część masy, kcal nie więcej niż czysty
 * tłuszcz. Zwraca pierwsze naruszenie albo `null`.
 */
function implausibilityPer100g(n: NutritionValues): string | null {
  if (n.kcal > MAX_KCAL_PER_100G)
    return `Kalorie na 100 g nie mogą przekroczyć ${MAX_KCAL_PER_100G}`;
  for (const [label, value] of [
    ["Białko", n.protein],
    ["Tłuszcze", n.fat],
    ["Węglowodany", n.carbs],
  ] as const) {
    if (value > 100) return `${label} na 100 g nie mogą przekroczyć 100 g`;
  }
  if (n.protein + n.fat + n.carbs > 100 + SUM_EPSILON) {
    return "Suma białka, tłuszczów i węglowodanów nie może przekroczyć 100 g na 100 g";
  }
  return null;
}

/** Czy wartości na 100 g da się zapisać w produkcie (np. podgląd w formularzu przed zapisem). */
export function isPlausiblePer100g(n: NutritionValues): boolean {
  return implausibilityPer100g(n) === null;
}

function assertPlausiblePer100g(n: Nutrition): void {
  const issue = implausibilityPer100g(n);
  invariant(issue === null, issue ?? "");
}

/** Każda miara ze słownika najwyżej raz w produkcie, z dodatnią wagą i własnym id. */
function validMeasures(measures: readonly HouseholdMeasure[]): HouseholdMeasure[] {
  const seenUnits = new Set<MeasureUnitId>();
  const seenIds = new Set<HouseholdMeasureId>();
  return measures.map((measure) => {
    invariant(measure.grams.value > 0, `Miara „${measure.name}” musi mieć dodatnią wagę`);
    invariant(!seenUnits.has(measure.unitId), `Miara „${measure.name}” jest podana dwa razy`);
    // Dwa wiersze z jednym id trafiłyby przy zapisie w tę samą miarę i jeden by zniknął.
    invariant(!seenIds.has(measure.id), `Miara „${measure.name}” ma powtórzony identyfikator`);
    seenUnits.add(measure.unitId);
    seenIds.add(measure.id);
    return measure;
  });
}
