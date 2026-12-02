import { invariant } from "../shared/domain-error";

/**
 * Rodzaj pory posiłku: dowolna pora dnia, o konkretnej godzinie albo przedział (od–do),
 * w którym należy zjeść (decyzja 2026-12-01).
 */
export const MEAL_TIME_KINDS = ["ANY", "AT", "RANGE"] as const;
export type MealTimeKind = (typeof MEAL_TIME_KINDS)[number];

/** Ostatnia minuta doby (23:59). Czasy w minutach od północy. */
export const LAST_MINUTE_OF_DAY = 24 * 60 - 1;

export interface MealTimeValues {
  readonly kind: MealTimeKind;
  /** `AT`: godzina; `RANGE`: początek przedziału. */
  readonly from?: number;
  /** `RANGE`: koniec przedziału (później niż `from`). */
  readonly to?: number;
}

/** Pora posiłku (value object). Formatowanie do wyświetlania: `@sano/core/format`. */
export class MealTime implements MealTimeValues {
  private constructor(
    readonly kind: MealTimeKind,
    readonly from?: number,
    readonly to?: number,
  ) {}

  static of({ kind, from, to }: MealTimeValues): MealTime {
    invariant(MEAL_TIME_KINDS.includes(kind), `Nieznany rodzaj pory posiłku: ${kind}`);
    if (kind === "ANY") {
      invariant(from === undefined && to === undefined, "Dowolna pora dnia nie ma godzin");
      return new MealTime(kind);
    }
    assertMinute(from, kind === "AT" ? "Godzina posiłku" : "Początek przedziału");
    if (kind === "AT") {
      invariant(to === undefined, "Posiłek o godzinie nie ma końca przedziału");
      return new MealTime(kind, from);
    }
    assertMinute(to, "Koniec przedziału");
    invariant(to! > from!, "Koniec przedziału musi być później niż początek");
    return new MealTime(kind, from, to);
  }

  static anyTime(): MealTime {
    return MealTime.of({ kind: "ANY" });
  }

  values(): MealTimeValues {
    return { kind: this.kind, from: this.from, to: this.to };
  }
}

function assertMinute(value: number | undefined, label: string): void {
  invariant(
    value !== undefined && Number.isInteger(value) && value >= 0 && value <= LAST_MINUTE_OF_DAY,
    `${label}: godzina od 0:00 do 23:59`,
  );
}
