import type { MeasureUnitId } from "../shared/ids";
import type { MeasureUnit } from "./measure-unit";

/** Port: słownik miar. Implementacja w `packages/core`. */
export interface MeasureUnitRepository {
  /** Posortowane po nazwie (po polsku). */
  findAll(): Promise<MeasureUnit[]>;
  findById(id: MeasureUnitId): Promise<MeasureUnit | null>;
  findByIds(ids: readonly MeasureUnitId[]): Promise<MeasureUnit[]>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: MeasureUnitId): Promise<boolean>;
  save(unit: MeasureUnit): Promise<void>;
  delete(id: MeasureUnitId): Promise<void>;
  /** W ilu produktach użyto każdej miary (brak klucza = 0). */
  countProducts(ids: readonly MeasureUnitId[]): Promise<Map<MeasureUnitId, number>>;
}
