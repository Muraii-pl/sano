"use client";

import type { PointerEvent, ReactNode, RefObject } from "react";
import type { Listbox } from "./use-listbox";

/**
 * Wysokość pola i pozycji listy. `md` (36/40 px) w adminie, który jest desktop-first;
 * `lg` (44 px) w `apps/web`, gdzie pole obsługuje się palcem (minimalny cel dotyku).
 */
export type SelectSize = "md" | "lg";

/** Wygląd pola jak `TextField`, żeby formularze miały jedną linię wizualną. */
export function triggerClass(size: SelectSize) {
  return (
    "group border-line bg-sheet rounded-control flex w-full min-w-0 cursor-pointer " +
    "items-center gap-2 border px-2 text-left font-normal " +
    "hover:border-muted aria-invalid:border-margin aria-invalid:border-2 " +
    "aria-disabled:cursor-default aria-disabled:opacity-40 " +
    (size === "lg" ? "min-h-11" : "min-h-9")
  );
}

export const CHEVRON_CLASS =
  "text-muted ml-auto shrink-0 transition-transform group-aria-expanded:rotate-180";

/** Wyłączona pozycja przekreślona: sam szary kolor myli się z placeholderem. */
function optionClass(size: SelectSize) {
  return (
    "flex cursor-pointer items-center gap-2 px-3 py-1.5 " +
    "data-active:bg-ink-soft aria-disabled:text-muted aria-disabled:cursor-default " +
    "aria-disabled:line-through " +
    (size === "lg" ? "min-h-11" : "min-h-10")
  );
}

interface FieldFrameProps {
  listbox: Listbox;
  /** Kliknięcie etykiety: fokus na polu (komponent pomija je, gdy pole jest zablokowane). */
  onLabelClick: () => void;
  label: ReactNode;
  hideLabel?: boolean;
  hint?: ReactNode;
  hintId: string;
  error?: string;
  /** Błąd jako `role="alert"` (ogłaszany od razu), np. komunikat pustego pola wymaganego. */
  errorAlert?: boolean;
  errorId: string;
  className?: string;
  children: ReactNode;
}

/** Etykieta, pole, podpowiedź i błąd: ten sam układ co `TextField`. */
export function FieldFrame({
  listbox,
  onLabelClick,
  label,
  hideLabel,
  hint,
  hintId,
  error,
  errorAlert,
  errorId,
  className = "",
  children,
}: FieldFrameProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {/* Nie `<label>`: ten łączy się tylko z polami natywnymi. Nazwę daje `aria-labelledby`,
          a kliknięcie etykiety przenosi fokus na pole, jak przy natywnym `<select>`. */}
      <div
        id={listbox.labelId}
        className={hideLabel ? "sr-only" : "text-sm font-bold"}
        onClick={onLabelClick}
      >
        {label}
      </div>
      {children}
      {hint ? (
        <p id={hintId} className="text-muted text-sm">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role={errorAlert ? "alert" : undefined}
          className="text-margin text-sm font-bold"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface ListboxPopupProps {
  listbox: Listbox;
  listRef: RefObject<HTMLUListElement | null>;
  multiple?: boolean;
  children: ReactNode;
}

/**
 * Rozwinięta lista w top layer (`popover="manual"`, `use-listbox`): kontener z `overflow` jej nie
 * przytnie. Otwiera się w górę, gdy pod polem brakuje miejsca. W DOM zostaje potomkiem pola, więc
 * klik w listę nie jest „kliknięciem obok”. Dzieci to `ListboxOption` w kolejności indeksów
 * (`use-listbox` szuka pozycji po indeksie dziecka); wyjątek: jeden `<li role="presentation">`
 * z informacją o braku wyników, gdy pozycji nie ma (`Combobox`).
 */
export function ListboxPopup({ listbox, listRef, multiple, children }: ListboxPopupProps) {
  if (!listbox.open) return null;
  return (
    <ul
      ref={listRef}
      id={listbox.listId}
      popover="manual"
      role="listbox"
      aria-labelledby={listbox.labelId}
      aria-multiselectable={multiple || undefined}
      tabIndex={-1}
      style={listbox.popupStyle}
      // Fokus zostaje na polu: kliknięcie w listę nie może go zabrać (to zamknęłoby listę przez blur).
      onMouseDown={(event) => event.preventDefault()}
      // `z-30` tylko dla przeglądarek bez Popover API (iOS < 17): tam lista jest zwykłym `fixed`
      // i przodek z `transform`/`filter` przesunąłby ją. Wysokość (`maxHeight`) liczy `use-listbox`.
      className="bg-sheet border-line rounded-control text-graphite z-30 overflow-y-auto overscroll-contain border p-0 py-1 shadow-lg"
    >
      {children}
    </ul>
  );
}

interface ListboxOptionProps {
  listbox: Listbox;
  index: number;
  /** `aria-selected`: w jednokrotnym wyborze aktywna pozycja, w wielokrotnym zaznaczona. */
  selected: boolean;
  disabled?: boolean;
  size: SelectSize;
  children: ReactNode;
}

export function ListboxOption({
  listbox,
  index,
  selected,
  disabled,
  size,
  children,
}: ListboxOptionProps) {
  // Tylko mysz: przy przewijaniu palcem `pointermove` przestawiałby aktywną pozycję.
  const onPointerMove = (event: PointerEvent<HTMLLIElement>) => {
    if (event.pointerType !== "mouse") return;
    if (!disabled && listbox.activeIndex !== index) listbox.hover(index);
  };
  return (
    <li
      id={listbox.optionId(index)}
      role="option"
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      data-active={listbox.activeIndex === index ? "" : undefined}
      onPointerMove={onPointerMove}
      onClick={() => listbox.pick(index)}
      className={optionClass(size)}
    >
      {children}
    </li>
  );
}

/** `aria-describedby` z podpowiedzi i błędu (tylko tych, które są). */
export function describedBy(
  hint: ReactNode,
  hintId: string,
  error: string | undefined,
  errorId: string,
) {
  return [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
}

/** Tekst pola, gdy lista nie ma żadnej pozycji. */
export const EMPTY_LABEL = "Brak pozycji";
