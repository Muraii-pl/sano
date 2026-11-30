/**
 * Wynik Server Action formularza (`useActionState`). Akcja nie rzuca złych danych do klienta,
 * tylko zwraca je tutaj: komunikat nad formularzem i błędy przy polach (klucz = ścieżka pola).
 */
export type FormState =
  | { status: "idle" }
  | { status: "saved"; message: string; at: number }
  | { status: "error"; error: string; fieldErrors: Record<string, string>; at: number };

export const IDLE: FormState = { status: "idle" };

/** Czas wyniku (0 dla `idle`): przy kilku akcjach jednego obiektu pokazujemy wynik ostatniej. */
export function stateTime(state: FormState): number {
  return state.status === "idle" ? 0 : state.at;
}

export function fieldError(state: FormState, path: string): string | undefined {
  return state.status === "error" ? state.fieldErrors[path] : undefined;
}
