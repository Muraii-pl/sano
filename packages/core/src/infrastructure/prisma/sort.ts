/**
 * Sortowanie po polsku. Baza ma kolację `en_US.utf8`, w której „Płatki” lądują za „Pomidorem”
 * (ł po o), więc kolejność alfabetyczną ustalamy tutaj, nie w `orderBy`. Listy są małe (słowniki).
 */
const plCollator = new Intl.Collator("pl-PL", { sensitivity: "base", numeric: true });

export function sortByName<T>(items: T[], name: (item: T) => string): T[] {
  return items.sort((a, b) => plCollator.compare(name(a), name(b)));
}
