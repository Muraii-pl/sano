import { MAX_SERVINGS } from "@sano/core/offline";

/** Surowa wartość `?porcje=` z adresu (online `searchParams`, offline `location.search`). */
export type ServingsParam = string | string[] | null | undefined;

/** Porcje z `?porcje=`: liczba całkowita 1..`MAX_SERVINGS`, inaczej `undefined` (porcje bazowe). */
export function parseServings(param: ServingsParam): number | undefined {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const servings = Number(raw);
  return servings >= 1 && servings <= MAX_SERVINGS ? servings : undefined;
}
