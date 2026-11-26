import { invariant } from "./domain-error";

/** Masa w gramach. Źródło prawdy dla ilości składników (docs/architecture.md#przeliczanie-porcji). */
export class Grams {
  private constructor(readonly value: number) {}

  static of(value: number): Grams {
    invariant(Number.isFinite(value) && value >= 0, `Niepoprawna gramatura: ${value}`);
    return new Grams(value);
  }

  static zero(): Grams {
    return new Grams(0);
  }

  multiply(factor: number): Grams {
    return Grams.of(this.value * factor);
  }

  add(other: Grams): Grams {
    return Grams.of(this.value + other.value);
  }
}
