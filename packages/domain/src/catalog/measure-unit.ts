import { invariant } from "../shared/domain-error";
import type { MeasureUnitId } from "../shared/ids";

export const MEASURE_NAME_MAX_LENGTH = 50;

/**
 * Pozycja słownika miar domowych (sztuka, łyżka, szklanka). Sama nazwa: wagę ma miara
 * produktu (`HouseholdMeasure`), bo zależy od produktu (łyżka mąki ≠ łyżka oleju).
 * Bez cyklu życia: zmiana nazwy działa od razu wszędzie, usunąć można tylko nieużywaną.
 */
export class MeasureUnit {
  private constructor(
    readonly id: MeasureUnitId,
    readonly name: string,
  ) {}

  static create({ id, name }: { id: MeasureUnitId; name: string }): MeasureUnit {
    const trimmed = name.trim();
    invariant(trimmed.length > 0, "Nazwa miary nie może być pusta");
    invariant(
      trimmed.length <= MEASURE_NAME_MAX_LENGTH,
      `Nazwa miary może mieć najwyżej ${MEASURE_NAME_MAX_LENGTH} znaków`,
    );
    return new MeasureUnit(id, trimmed);
  }

  rename(name: string): MeasureUnit {
    return MeasureUnit.create({ id: this.id, name });
  }
}
