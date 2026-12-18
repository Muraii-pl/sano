import { KCAL_PER_GRAM } from "@sano/domain";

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

/** Gramy z dokładnością do 0,1 g, np. „2,5 g” (admin: ile zostało do opisania w krokach). */
export function formatGramsPrecise(grams: number): string {
  return withUnit(plDecimal.format(grams), "g");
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
export function formatPercent(
  fraction: number,
  /** Kierunek zaokrąglenia, np. „floor” przy „zostało do celu”, żeby 99,6% nie wyglądało na 100%. */
  rounding: "halfExpand" | "floor" | "ceil" = "halfExpand",
): string {
  // Do pełnych procentów w wybranym kierunku, potem zwykłe formatowanie (bez dalszego zaokrąglania).
  const percent =
    rounding === "floor"
      ? Math.floor(fraction * 100)
      : rounding === "ceil"
        ? Math.ceil(fraction * 100)
        : fraction * 100;
  return plPercent.format(percent / 100).replace(/\s/g, NBSP);
}

/** Rozmiar pliku w megabajtach (1 MB = 1024 × 1024 B), np. „10 MB”. */
export function formatMegabytes(bytes: number): string {
  return withUnit(plDecimal.format(bytes / (1024 * 1024)), "MB");
}

/** Rozdzielczość w megapikselach, np. „50 Mpx”. */
export function formatMegapixels(pixels: number): string {
  return withUnit(plDecimal.format(pixels / 1_000_000), "Mpx");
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

/**
 * Odwołanie do składnika w treści kroku: „oliwa z oliwek (1 x łyżeczka, 5 g)” albo „jogurt (150 g)”.
 * Nazwa w środku zdania: pierwsza litera mała, ale tylko w zwykłym słowie (druga litera mała);
 * skrót albo marka („OSM masło”, „UHT”) zostaje bez zmian.
 */
export function formatStepReference(
  productName: string,
  grams: number,
  measure?: { name: string; quantity: number },
): string {
  const name = /^\p{Lu}\p{Ll}/u.test(productName)
    ? productName.charAt(0).toLocaleLowerCase("pl") + productName.slice(1)
    : productName;
  const amount = measure
    ? `${formatMeasure(measure.quantity, measure.name)}, ${formatGrams(grams)}`
    : formatGrams(grams);
  return `${name} (${amount})`;
}

/** Minuty od północy → „7:30” (godzina bez zera wiodącego, jak w polskich rozkładach). */
export function formatClock(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${hours}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Minuty od północy → „07:30” (wartość pola `type="time"`). */
export function formatClockInput(minutes: number): string {
  return formatClock(minutes).padStart(5, "0");
}

/** Pora posiłku: „7:00–9:00”, „16:00” albo „dowolna pora dnia”. */
export function formatMealTime(time: {
  kind: "ANY" | "AT" | "RANGE";
  from?: number;
  to?: number;
}): string {
  if (time.kind === "ANY" || time.from === undefined) return "dowolna pora dnia";
  if (time.kind === "AT" || time.to === undefined) return formatClock(time.from);
  return `${formatClock(time.from)}–${formatClock(time.to)}`;
}

/** Dzień RRRR-MM-DD jako data w UTC (bez przesunięć strefy przy formatowaniu). */
function calendarDay(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

const plDayTitle = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const plWeekdayShort = new Intl.DateTimeFormat("pl-PL", { weekday: "short", timeZone: "UTC" });
const plDayOfMonth = new Intl.DateTimeFormat("pl-PL", { day: "numeric", timeZone: "UTC" });

/** „środa, 3 grudnia” (tytuł planu dnia innego niż dziś). */
export function formatDayTitle(date: string): string {
  return plDayTitle.format(calendarDay(date));
}

/** „pon.”, „wt.” (pasek tygodnia). */
export function formatWeekdayShort(date: string): string {
  return plWeekdayShort.format(calendarDay(date));
}

/** „3” (dzień miesiąca w pasku tygodnia). */
export function formatDayOfMonth(date: string): string {
  return plDayOfMonth.format(calendarDay(date));
}

/** Kcal bez jednostki, np. „826” (wąska kolumna paska tygodnia; jednostka w etykiecie). */
export function formatKcalValue(kcal: number): string {
  return plInteger.format(kcal).replace(/\s/g, NBSP);
}

/** „środa, 9 grudnia”, z rokiem, gdy inny niż bieżący („wtorek, 5 stycznia 2027”). */
export function formatDayLabel(date: string, today: string): string {
  return date.slice(0, 4) === today.slice(0, 4)
    ? formatDayTitle(date)
    : `${formatDayTitle(date)} ${date.slice(0, 4)}`;
}

/** Tytuł dnia planu: „Dziś” albo „Środa, 9 grudnia” (z rokiem, gdy inny niż bieżący). */
export function formatDayHeading(date: string, today: string): string {
  if (date === today) return "Dziś";
  const label = formatDayLabel(date, today);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const plDayMonthShort = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** „pon. 14 gru” (dzień na liście zakupów i w wyborze dni). */
export function formatDayShort(date: string): string {
  return `${formatWeekdayShort(date)}${NBSP}${plDayMonthShort.format(calendarDay(date))}`;
}

/**
 * Dni listy zakupów: kolejne jako zakres („pon. 14 gru – nd. 20 gru, 7 dni”), pojedynczy dzień
 * („śr. 16 gru”), a z przerwami wypisane po kolei („pon. 14 gru, śr. 16 gru”).
 */
export function formatShoppingDays(dates: readonly string[]): string {
  if (dates.length === 0) return "";
  if (dates.length === 1) return formatDayShort(dates[0]!);
  const consecutive = dates.every(
    (date, i) =>
      i === 0 ||
      calendarDay(date).getTime() - calendarDay(dates[i - 1]!).getTime() === 24 * 60 * 60 * 1000,
  );
  if (!consecutive) return dates.map(formatDayShort).join(", ");
  const days = formatCount(dates.length, { one: "dzień", few: "dni", many: "dni" });
  return `${formatDayShort(dates[0]!)} – ${formatDayShort(dates.at(-1)!)}, ${days}`;
}

// Bez `timeZone`: chwila w strefie urządzenia (widok offline, przeglądarka użytkownika).
const plDateTimeShort = new Intl.DateTimeFormat("pl-PL", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** „17.12, 14:05” (z kiedy są dane trybu offline). `iso` to chwila, np. `fetchedAt` migawki. */
export function formatDateTimeShort(iso: string): string {
  return plDateTimeShort.format(new Date(iso));
}

/** Nazwy makroskładników w dopełniaczu, w kolejności tekstu. */
const MACRO_GENITIVE = { protein: "białka", carbs: "węglowodanów", fat: "tłuszczu" } as const;

/**
 * Współczynniki z reguły kcal produktu (`KCAL_PER_GRAM` z domeny) jako tekst ostrzeżenia:
 * „4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu”. Makro z tą samą wartością w jednej grupie.
 * Zakłada współczynniki całkowite (Atwater: 4/9/4) i najwyżej dwa makro w grupie; inne wartości
 * wymagałyby ułamków w tekście i łączenia „a, b i c”.
 */
export function formatKcalPerGram(): string {
  const groups = new Map<number, string[]>();
  for (const macro of Object.keys(MACRO_GENITIVE) as (keyof typeof MACRO_GENITIVE)[]) {
    const factor = KCAL_PER_GRAM[macro];
    groups.set(factor, [...(groups.get(factor) ?? []), MACRO_GENITIVE[macro]]);
  }
  return [...groups]
    .map(([factor, names]) => `${plInteger.format(factor)}${NBSP}kcal/g ${names.join(" i ")}`)
    .join(", ");
}
