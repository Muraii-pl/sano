import { invariant } from "./domain-error";
import type { Grams } from "./grams";

export interface NutritionValues {
  readonly kcal: number;
  readonly protein: number;
  readonly fat: number;
  readonly carbs: number;
}

/** Wartości odżywcze: kcal oraz białko, tłuszcze i węglowodany w gramach. */
export class Nutrition implements NutritionValues {
  private constructor(
    readonly kcal: number,
    readonly protein: number,
    readonly fat: number,
    readonly carbs: number,
  ) {}

  static of({ kcal, protein, fat, carbs }: NutritionValues): Nutrition {
    for (const [name, value] of Object.entries({ kcal, protein, fat, carbs })) {
      invariant(Number.isFinite(value) && value >= 0, `Niepoprawna wartość ${name}: ${value}`);
    }
    return new Nutrition(kcal, protein, fat, carbs);
  }

  static zero(): Nutrition {
    return new Nutrition(0, 0, 0, 0);
  }

  add(other: Nutrition): Nutrition {
    return new Nutrition(
      this.kcal + other.kcal,
      this.protein + other.protein,
      this.fat + other.fat,
      this.carbs + other.carbs,
    );
  }

  scale(factor: number): Nutrition {
    return Nutrition.of({
      kcal: this.kcal * factor,
      protein: this.protein * factor,
      fat: this.fat * factor,
      carbs: this.carbs * factor,
    });
  }

  /** Zakłada, że `this` to wartości na 100 g; zwraca wartości dla podanej masy. */
  forAmount(amount: Grams): Nutrition {
    return this.scale(amount.value / 100);
  }
}
