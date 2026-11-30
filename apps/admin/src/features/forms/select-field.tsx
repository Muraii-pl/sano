import type { ReactNode, SelectHTMLAttributes } from "react";

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  id: string;
  label: ReactNode;
  error?: string;
  hideLabel?: boolean;
  /** Pierwsza, pusta pozycja (np. „Wybierz…”). */
  placeholder?: string;
  options: readonly { value: string; label: string }[];
}

/** Lista wyboru z etykietą i błędem powiązanym przez `aria-describedby` (jak `TextField`). */
export function SelectField({
  id,
  label,
  error,
  hideLabel,
  placeholder,
  options,
  className = "",
  ...select
}: SelectFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-bold"}>
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="border-line bg-sheet rounded-control aria-invalid:border-margin min-h-9 w-full min-w-0 border px-2 aria-invalid:border-2"
        {...select}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} className="text-margin text-sm font-bold">
          {error}
        </p>
      ) : null}
    </div>
  );
}
