/**
 * Formatowanie liczb do wyświetlania, wspólne dla web i admin.
 * To jedyne miejsce, w którym zaokrąglamy wartości (docs/architecture.md#przeliczanie-porcji).
 */

const plNumber = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });

export function formatGrams(grams: number): string {
  return `${Math.round(grams)} g`;
}

export function formatKcal(kcal: number): string {
  return `${Math.round(kcal)} kcal`;
}

export function formatMacro(grams: number): string {
  return `${Math.round(grams)} g`;
}

/** Ilość miar domowych zaokrąglona do 0,5, np. „1,5 x łyżeczka”. */
export function formatMeasure(quantity: number, name: string): string {
  const rounded = Math.max(0.5, Math.round(quantity * 2) / 2);
  return `${plNumber.format(rounded)} x ${name}`;
}

/** Linia składnika w stylu „2 x sztuka (320 g)” albo samo „30 g”. */
export function formatIngredientAmount(
  grams: number,
  measure?: { name: string; quantity: number },
): string {
  return measure
    ? `${formatMeasure(measure.quantity, measure.name)} (${formatGrams(grams)})`
    : formatGrams(grams);
}
