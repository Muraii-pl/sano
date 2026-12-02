import type { InputHTMLAttributes, ReactNode } from "react";

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: ReactNode;
  error?: string;
  /** Jednostka za polem, np. „g”. */
  suffix?: string;
  /** Podpowiedź pod polem (powiązana z polem przez `aria-describedby`, jak błąd). */
  hint?: ReactNode;
  /** Klasy samego pola (np. `w-24` dla krótkiej liczby); domyślnie pełna szerokość. */
  inputClassName?: string;
  /** Etykieta tylko dla czytników (np. w wierszu tabeli z nagłówkami kolumn). */
  hideLabel?: boolean;
}

/** Pole tekstowe z etykietą i błędem powiązanym przez `aria-describedby`. */
export function TextField({
  id,
  label,
  error,
  suffix,
  hint,
  inputClassName = "w-full",
  hideLabel,
  className = "",
  ...input
}: TextFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-bold"}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`border-line bg-sheet rounded-control aria-invalid:border-margin min-h-9 min-w-0 border px-3 aria-invalid:border-2 ${inputClassName}`}
          {...input}
        />
        {suffix ? (
          <span className="text-muted shrink-0 text-sm" aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-muted text-sm">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-margin text-sm font-bold">
          {error}
        </p>
      ) : null}
    </div>
  );
}
