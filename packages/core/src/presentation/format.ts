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

/** Makro z dokładnością do 0,1 g, np. „0,3 g” (słownik produktów w adminie, wartości na 100 g). */
export function formatMacroPrecise(grams: number): string {
  return withUnit(plDecimal.format(grams), "g");
}

const plPercent = new Intl.NumberFormat("pl-PL", { style: "percent", maximumFractionDigits: 0 });

/** Ułamek jako procent, zaokrąglony do całości: 0,163 → „16%” (pl-PL: z twardą spacją, „16 %”). */
export function formatPercent(fraction: number): string {
  return plPercent.format(fraction).replace(/\s/g, NBSP);
}

export function formatMinutes(minutes: number): string {
  return withUnit(plInteger.format(minutes), "min");
}

const plPlural = new Intl.PluralRules("pl-PL");

/** Formy rzeczownika po liczebniku: 1 produkt, 2–4 produkty, 5+ produktów. */
export interface PluralForms {
  one: string;
  few: string;
  many: string;
}

/**
 * Liczba całkowita z polską odmianą, np. `formatCount(3, { one: "produkt", few: "produkty", many: "produktów" })`
 * → „3 produkty”. Tylko liczby całkowite: dla ułamków Intl zwraca formę „other”, wtedy bierzemy `many`.
 */
export function formatCount(count: number, forms: PluralForms): string {
  const rule = plPlural.select(count);
  const form = rule === "one" || rule === "few" || rule === "many" ? forms[rule] : forms.many;
  return withUnit(plInteger.format(count), form);
}

/** Liczba porcji z polską odmianą: „1 porcja”, „3 porcje”, „5 porcji”, „12 porcji”. */
export function formatServings(servings: number): string {
  return formatCount(servings, { one: "porcja", few: "porcje", many: "porcji" });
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
