"use client";

import { useRef } from "react";
import type { SelectDay } from "./week-bar";

interface DatePickerProps {
  action: SelectDay;
  selected: string;
  /** Zakres dat planu z core (`MIN_PLAN_DATE`, `MAX_PLAN_DATE`). */
  min: string;
  max: string;
}

/**
 * Kalendarz z dowolną datą (systemowy wybór daty na telefonie). Pełna data w zakresie wybiera
 * dzień od razu; wpisywanie z klawiatury daje po drodze lata typu 0002 albo 0202 (poza zakresem),
 * więc te nie wysyłają formularza. Bez JS zostaje przycisk „Pokaż”.
 */
export function DatePicker({ action, selected, min, max }: DatePickerProps) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={action} className="flex items-center gap-1">
      <label className="sr-only" htmlFor="plan-date">
        Wybierz dzień z kalendarza
      </label>
      <input
        id="plan-date"
        type="date"
        name="date"
        required
        min={min}
        max={max}
        // Klucz z wartością: po wyborze dnia strzałkami pole pokazuje nową datę.
        key={selected}
        defaultValue={selected}
        onChange={(e) => {
          const value = e.currentTarget.value;
          if (value && value >= min && value <= max) form.current?.requestSubmit();
        }}
        className="border-line bg-sheet rounded-control min-h-11 border px-2"
      />
      <noscript>
        <button type="submit" className="min-h-11 px-2 font-bold">
          Pokaż
        </button>
      </noscript>
    </form>
  );
}
