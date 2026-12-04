/**
 * Tekst do porównania w wyszukiwaniu: bez wielkości liter i polskich znaków („Łosoś” → „losos”),
 * żeby „lo” znalazło „Łosoś”. `ł` nie rozkłada się w NFD na literę i znak diakrytyczny, więc
 * osobno. Zwykły moduł (bez `"use client"`): można go wołać także po stronie serwera.
 */
export function normalizeForSearch(text: string): string {
  return text
    .toLocaleLowerCase("pl")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ł/g, "l")
    .trim();
}

/** „1 wynik”, „3 wyniki”, „5 wyników” (polska odmiana liczebnika). */
export function resultsLabel(count: number): string {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return "1 wynik";
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} wyniki`;
  return `${count} wyników`;
}
