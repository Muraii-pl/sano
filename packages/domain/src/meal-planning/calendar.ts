import { invariant } from "../shared/domain-error";

/**
 * Dni kalendarzowe jako tekst RRRR-MM-DD (bez strefy czasu i godzin). Arytmetyka na północy UTC,
 * więc zmiana czasu letniego nie przesuwa dni.
 */

/**
 * Zakres dat planu. Techniczny, nie produktowy (planować można dowolny dzień): poza nim
 * arytmetyka dat JS i kolumna `DATE` dają niepoprawne wartości (np. rok 10000).
 */
export const MIN_PLAN_DATE = "1900-01-01";
export const MAX_PLAN_DATE = "2999-12-31";

/** Dzień kalendarza w zakresie dat planu. */
export function isPlanDate(value: string): boolean {
  return isCalendarDate(value) && value >= MIN_PLAN_DATE && value <= MAX_PLAN_DATE;
}

/** RRRR-MM-DD i istniejący dzień kalendarza (np. bez 2026-02-30). */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function toUtc(date: string): Date {
  invariant(isCalendarDate(date), `Niepoprawna data: ${date}`);
  return new Date(`${date}T00:00:00Z`);
}

/** Data przesunięta o `days` dni (ujemne: wstecz). */
export function addDays(date: string, days: number): string {
  const result = toUtc(date);
  result.setUTCDate(result.getUTCDate() + days);
  const text = result.toISOString().slice(0, 10);
  // Poza latami 0000–9999 `toISOString` daje np. „+010000-01”: nie przepuszczamy tego dalej.
  invariant(isCalendarDate(text), `Data poza zakresem: ${date} ${days >= 0 ? "+" : ""}${days} dni`);
  return text;
}

/** Tydzień od poniedziałku do niedzieli, w którym leży `date` (7 dat). */
export function weekOf(date: string): string[] {
  // getUTCDay: 0 = niedziela; poniedziałek to początek tygodnia.
  const sinceMonday = (toUtc(date).getUTCDay() + 6) % 7;
  const monday = addDays(date, -sinceMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
