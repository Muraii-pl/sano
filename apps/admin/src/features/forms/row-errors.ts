import { useState } from "react";
import { fieldError, stateTime, type FormState } from "./form-state";

/**
 * Błędy wierszy listy (ścieżki z numerem, np. `ingredients.2.grams`). Po przesunięciu albo
 * usunięciu wiersza numery się przesuwają, więc błędy z ostatniego zapisu wskazywałyby inny wiersz:
 * chowamy je do następnego zapisu (`markLayoutChanged`). Błędy całej listy zostają.
 */
export function useRowErrors(state: FormState) {
  const [staleAt, setStaleAt] = useState<number | null>(null);
  const fresh = staleAt !== stateTime(state);
  return {
    rowError: (path: string) => (fresh ? fieldError(state, path) : undefined),
    markLayoutChanged: () => setStaleAt(stateTime(state)),
  };
}
