import type { ReactNode } from "react";

export interface MarginListProps {
  items: readonly ReactNode[];
  /** Numer pierwszej pozycji (domyślnie 1). */
  start?: number;
  "aria-label"?: string;
  className?: string;
}

/**
 * Lista numerowana jak w zeszycie: numery stoją na lewo od czerwonej linii marginesu.
 * Tylko dla treści, która naprawdę jest sekwencją (kroki przepisu, posiłki w dniu).
 */
export function MarginList({ items, start = 1, className = "", ...rest }: MarginListProps) {
  return (
    // role="list": Safari/VoiceOver gubi semantykę listy przy `list-style: none` (preflight Tailwinda).
    <ol
      role="list"
      start={start}
      className={`flex flex-col ${className}`.trim()}
      aria-label={rest["aria-label"]}
    >
      {items.map((item, index) => (
        <li key={index} className="grid grid-cols-[2.5rem_1fr]">
          <span
            aria-hidden="true"
            className="font-display text-margin pt-3 pr-3 text-right text-lg leading-7 font-bold"
          >
            {start + index}
          </span>
          {/* Ta sama wysokość linii co numer: numer stoi na wysokości pierwszej linii tekstu. */}
          <div className="margin-rule py-3 pl-4 leading-7">{item}</div>
        </li>
      ))}
    </ol>
  );
}
