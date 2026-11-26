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

export interface ProductProps {
  readonly id: ProductId;
  readonly name: string;
  /** Wartości odżywcze na 100 g. */
  readonly nutritionPer100g: Nutrition;
  readonly measures: readonly HouseholdMeasure[];
}

/** Produkt z katalogu (składnik bazowy). */
export class Product {
  private constructor(private readonly props: ProductProps) {}

  static create(props: ProductProps): Product {
    invariant(props.name.trim().length > 0, "Nazwa produktu nie może być pusta");
    for (const measure of props.measures) {
      invariant(measure.grams.value > 0, `Miara „${measure.name}” musi mieć dodatnią wagę`);
    }
    return new Product(props);
  }

  get id(): ProductId {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get nutritionPer100g(): Nutrition {
    return this.props.nutritionPer100g;
  }

  get measures(): readonly HouseholdMeasure[] {
    return this.props.measures;
  }

  measure(id: HouseholdMeasureId): HouseholdMeasure | undefined {
    return this.props.measures.find((m) => m.id === id);
  }

  nutritionFor(amount: Grams): Nutrition {
    return this.props.nutritionPer100g.forAmount(amount);
  }
}
