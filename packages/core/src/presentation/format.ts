/**
 * Formatowanie liczb do wyświetlania, wspólne dla web i admin.
 * To jedyne miejsce, w którym zaokrąglamy wartości (docs/architecture.md#przeliczanie-porcji).
 * Liczby przez Intl (polski separator tysięcy), a między liczbą i jednostką twarda spacja,
 * żeby „320 g” nigdy nie rozdzieliło się na dwa wiersze.
 */

const NBSP = " ";
const plInteger = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 });
const plDecimal = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });

function withUnit(value: string, unit: string): string {
  // Intl używa w pl-PL spacji jako separatora tysięcy: zamieniamy ją na twardą.
  return `${value.replace(/\s/g, NBSP)}${NBSP}${unit}`;
}

export function formatGrams(grams: number): string {
  return withUnit(plInteger.format(grams), "g");
}

export function formatKcal(kcal: number): string {
  return withUnit(plInteger.format(kcal), "kcal");
}

export function formatMacro(grams: number): string {
  return withUnit(plInteger.format(grams), "g");
}

export function formatMinutes(minutes: number): string {
  return withUnit(plInteger.format(minutes), "min");
}

/** Ilość miar domowych zaokrąglona do 0,5, np. „1,5 x łyżeczka”. */
export function formatMeasure(quantity: number, name: string): string {
  const rounded = Math.max(0.5, Math.round(quantity * 2) / 2);
  return `${plDecimal.format(rounded)}${NBSP}x${NBSP}${name}`;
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
