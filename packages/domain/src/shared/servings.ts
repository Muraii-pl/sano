import { invariant } from "./domain-error";

export const MAX_SERVINGS = 20;

/** Liczba porcji: dodatnia liczba całkowita. */
export class Servings {
  private constructor(readonly value: number) {}

  static of(value: number): Servings {
    invariant(
      Number.isInteger(value) && value >= 1 && value <= MAX_SERVINGS,
      `Liczba porcji musi być liczbą całkowitą od 1 do ${MAX_SERVINGS}, otrzymano: ${value}`,
    );
    return new Servings(value);
  }

  /** Mnożnik do przeliczenia ilości z `base` porcji na tę liczbę porcji. */
  ratioTo(base: Servings): number {
    return this.value / base.value;
  }
}
