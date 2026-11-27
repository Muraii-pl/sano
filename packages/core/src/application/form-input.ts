/** Pomocnicze schematy zod dla pól formularzy (tekst z `FormData`). */

/**
 * Tekst z formularza → liczba: przyjmuje `2,5` i `2.5`. Pusty → `undefined` („podaj wartość”),
 * coś innego niż liczba → `NaN` („podaj liczbę”). Liczba z kodu przechodzi bez zmian.
 */
export function parseDecimal(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (text === "") return undefined;
  return /^\d+([.,]\d+)?$/.test(text) ? Number(text.replace(",", ".")) : Number.NaN;
}

/** Komunikat zod dla pola liczbowego: brak wartości albo nie-liczba. */
export function numberError(label: string, example: string) {
  return (issue: { input: unknown }) =>
    issue.input === undefined
      ? `${label}: podaj wartość`
      : `${label}: podaj liczbę, np. ${example}`;
}
