import type { KcalConsistency } from "@sano/domain";
import type { KcalCheckDto } from "./dto";

// Plik importuje tylko typy: używa go strona produktu (serwer) i podgląd w formularzu
// (`@sano/core/preview`, klient).

/** Odchylenie z domeny do DTO: `Infinity` (wyliczone 0, a wpisane nie) → `null`, bo JSON go nie zna. */
export function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

/** Wynik domeny → DTO, jedno mapowanie dla serwera i podglądu. */
export function toKcalCheckDto(
  check: KcalConsistency,
  enteredKcal: number,
  tolerancePercent: number,
): KcalCheckDto {
  return {
    enteredKcal,
    expectedKcal: check.expectedKcal,
    difference: check.difference,
    deviation: finiteOrNull(check.deviation),
    consistent: check.consistent,
    tolerancePercent,
  };
}
