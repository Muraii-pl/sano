import { invariant } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type { HouseholdMeasureId, ProductId } from "../shared/ids";
import type { Nutrition } from "../shared/nutrition";

/** Miara domowa produktu, np. „sztuka = 160 g”, „łyżeczka = 5 g”. */
export interface HouseholdMeasure {
  readonly id: HouseholdMeasureId;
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
export const MEASURE_NAME_MAX_LENGTH = 50;
/** Najwięcej kcal w 100 g: czysty tłuszcz (9 kcal/g). */
export const MAX_KCAL_PER_100G = 900;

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

  /** Odtworzenie produktu (np. z bazy) z pełnym sprawdzeniem niezmienników. */
  static create(props: ProductProps): Product {
    invariant(PRODUCT_STATUSES.includes(props.status), `Nieznany status: ${props.status}`);
    return new Product({ ...validDetails(props), id: props.id, status: props.status });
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

  /** Czy produkt można wybrać jako składnik lub zamiennik w nowym (lub edytowanym) przepisie. */
  isAvailableForNewRecipes(): boolean {
    return this.props.status === "PUBLISHED";
  }

  update(details: ProductDetails): Product {
    invariant(this.isEditable(), `Nie można edytować produktu „${this.name}”: nie jest szkicem`);
    return Product.create({ ...this.props, ...details });
  }

  publish(): Product {
    invariant(this.props.status === "DRAFT", `Opublikować można tylko szkic („${this.name}”)`);
    return new Product({ ...this.props, status: "PUBLISHED" });
  }

  archive(): Product {
    invariant(
      this.props.status === "PUBLISHED",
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

/** Wartości na 100 g muszą być fizycznie możliwe: makro to część masy, kcal nie więcej niż czysty tłuszcz. */
function assertPlausiblePer100g(n: Nutrition): void {
  invariant(
    n.kcal <= MAX_KCAL_PER_100G,
    `Kalorie na 100 g nie mogą przekroczyć ${MAX_KCAL_PER_100G}`,
  );
  for (const [label, value] of [
    ["Białko", n.protein],
    ["Tłuszcze", n.fat],
    ["Węglowodany", n.carbs],
  ] as const) {
    invariant(value <= 100, `${label} na 100 g nie mogą przekroczyć 100 g`);
  }
  invariant(
    n.protein + n.fat + n.carbs <= 100 + SUM_EPSILON,
    "Suma białka, tłuszczów i węglowodanów nie może przekroczyć 100 g na 100 g",
  );
}

function validMeasures(measures: readonly HouseholdMeasure[]): HouseholdMeasure[] {
  const seen = new Set<string>();
  return measures.map((measure) => {
    const name = measure.name.trim();
    invariant(name.length > 0, "Nazwa miary nie może być pusta");
    invariant(
      name.length <= MEASURE_NAME_MAX_LENGTH,
      `Nazwa miary może mieć najwyżej ${MEASURE_NAME_MAX_LENGTH} znaków`,
    );
    invariant(measure.grams.value > 0, `Miara „${name}” musi mieć dodatnią wagę`);
    const key = name.toLocaleLowerCase("pl-PL");
    invariant(!seen.has(key), `Miara „${name}” jest podana dwa razy`);
    seen.add(key);
    return { ...measure, name };
  });
}
