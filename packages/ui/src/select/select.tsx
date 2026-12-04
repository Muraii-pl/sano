"use client";

import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "../icons";
import {
  CHEVRON_CLASS,
  EMPTY_LABEL,
  FieldFrame,
  ListboxOption,
  ListboxPopup,
  describedBy,
  triggerClass,
  type SelectSize,
} from "./parts";
import type { SelectOption } from "./types";
import { useControllable, useFormReset } from "./use-controllable";
import { useListbox } from "./use-listbox";
import { useRequired } from "./use-required";

export interface SelectProps {
  id: string;
  label: ReactNode;
  /** Pozycje listy. Wartości (`value`) muszą być unikalne, jak w natywnym `<select>`. */
  options: readonly SelectOption[];
  /**
   * Nazwa pola w FormData (ukryty `<input>`). Bez niej pole nie trafia do formularza. Trafia
   * tylko wartość widoczna w polu: wartość spoza opcji nie jest wysyłana, jak w natywnym `<select>`.
   * Dlatego pól powtarzanych w wierszach (ta sama nazwa) nie paruj po indeksie przez `name`:
   * wiersz z wartością spoza opcji nic nie wyśle i przesunie kolejne. Wtedy własny
   * `<input type="hidden">` w każdym wierszu (np. `product-form.tsx`) albo JSON całej listy.
   */
  name?: string;
  /** Wartość kontrolowana. Razem z `onValueChange`. */
  value?: string;
  /** Wartość początkowa pola niekontrolowanego. */
  defaultValue?: string;
  /**
   * Zmiana wartości przez użytkownika. Ukryty input nie emituje zdarzeń `change`/`input`, więc
   * kod reagujący na zmianę (np. filtr, który od razu wysyła formularz) bierze wartość stąd,
   * a nie z formularza: ten w chwili wywołania ma jeszcze starą wartość.
   */
  onValueChange?: (value: string) => void;
  /**
   * Pierwsza pozycja o pustej wartości (np. „Wybierz…”, „Wszystkie”), wybieralna jak pusta `<option>` w natywnym `<select>`.
   * Bez niej pole niekontrolowane startuje od pierwszej opcji, jak natywny `<select>`.
   * Nie łącz z opcją o pustej wartości.
   */
  placeholder?: string;
  error?: string;
  hint?: ReactNode;
  hideLabel?: boolean;
  disabled?: boolean;
  /**
   * Pole wymagane: wysyłka bez wyboru (albo z wybranym placeholderem) zatrzymuje formularz,
   * pokazuje `requiredMessage` i daje polu fokus. Walidację i tak powtarza Server Action.
   */
  required?: boolean;
  /** Komunikat pustego pola wymaganego. */
  requiredMessage?: string;
  autoFocus?: boolean;
  /** `lg` (44 px) w aplikacji na telefon (`apps/web`); domyślnie `md`. */
  size?: SelectSize;
  className?: string;
}

/**
 * Lista jednokrotnego wyboru bez natywnego `<select>`: własny wygląd listy, ten sam w każdej
 * przeglądarce. Klawiatura jak w natywnej liście (strzałki, Home/End, PageUp/PageDown,
 * Enter/Spacja, Escape, Tab, wpisywanie pierwszych liter). Wartość trafia do formularza przez
 * ukryty `<input name>`, więc działa z Server Actions tak samo jak natywny `<select name>`.
 */
export function Select({
  id,
  label,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  error,
  hint,
  hideLabel,
  disabled,
  required,
  requiredMessage = "Wybierz pozycję",
  autoFocus,
  size = "md",
  className,
}: SelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const items = useMemo<readonly SelectOption[]>(
    () => (placeholder !== undefined ? [{ value: "", label: placeholder }, ...options] : options),
    [placeholder, options],
  );
  const initial = defaultValue ?? (placeholder !== undefined ? "" : (options[0]?.value ?? ""));
  const [current, setCurrent, resetCurrent] = useControllable(value, initial, onValueChange);
  const selectedIndex = items.findIndex((item) => item.value === current);
  const selected = selectedIndex >= 0 ? items[selectedIndex] : undefined;

  const initialIndex = useCallback(() => selectedIndex, [selectedIndex]);
  const onPick = useCallback(
    (index: number) => {
      const next = items[index]?.value;
      if (next !== undefined && next !== selected?.value) setCurrent(next);
    },
    [items, selected, setCurrent],
  );
  const listbox = useListbox({ id, items, disabled, initialIndex, onPick, rootRef, listRef });

  useFormReset(rootRef, () => resetCurrent(initial));

  useEffect(() => {
    if (autoFocus) triggerRef.current?.focus();
    // Tylko przy montowaniu, jak natywny `autoFocus`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const missing = useRequired(rootRef, {
    required,
    disabled,
    isEmpty: !selected || selected.value === "",
  });
  // Komunikat pustego pola ma pierwszeństwo: jest świeższy niż błąd z ostatniej wysyłki.
  const shownError = missing ? requiredMessage : error;

  const onLabelClick = () => {
    if (!disabled) triggerRef.current?.focus();
  };

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const showsPlaceholder = !selected || (placeholder !== undefined && selected.value === "");
  const text = selected?.label ?? placeholder ?? (items.length === 0 ? EMPTY_LABEL : " ");

  return (
    <FieldFrame
      listbox={listbox}
      onLabelClick={onLabelClick}
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      hintId={hintId}
      error={shownError}
      // Komunikat pustego pola pojawia się po próbie wysyłki: czytnik ma go ogłosić od razu.
      errorAlert={missing}
      errorId={errorId}
      className={className}
    >
      <div ref={rootRef} className="relative" onBlur={listbox.onRootBlur}>
        <div
          ref={triggerRef}
          id={id}
          role="combobox"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={listbox.labelId}
          aria-haspopup="listbox"
          aria-expanded={listbox.open}
          // Lista istnieje w DOM tylko po rozwinięciu: wskazujemy ją tylko wtedy.
          aria-controls={listbox.open ? listbox.listId : undefined}
          aria-activedescendant={
            listbox.activeIndex >= 0 ? listbox.optionId(listbox.activeIndex) : undefined
          }
          aria-invalid={shownError ? true : undefined}
          aria-describedby={describedBy(hint, hintId, shownError, errorId)}
          aria-required={required || undefined}
          aria-disabled={disabled || undefined}
          // Znacznik dla `use-required` (`REQUIRED_MISSING_ATTR`): fokus dostaje pierwsze
          // takie pole w dokumencie.
          data-required-missing={missing ? "" : undefined}
          onClick={disabled ? undefined : listbox.toggle}
          onKeyDown={listbox.onTriggerKeyDown}
          className={triggerClass(size)}
        >
          <span className={`min-w-0 truncate ${showsPlaceholder ? "text-muted" : ""}`}>{text}</span>
          <ChevronDownIcon className={CHEVRON_CLASS} />
        </div>
        <ListboxPopup listbox={listbox} listRef={listRef}>
          {items.map((item, index) => {
            const isSelected = index === selectedIndex;
            return (
              <ListboxOption
                // Indeks w kluczu: placeholder i opcja mogą mieć tę samą (pustą) wartość.
                key={`${index}:${item.value}`}
                listbox={listbox}
                index={index}
                // Wzorzec APG: w jednokrotnym wyborze `aria-selected` ma aktywna pozycja
                // (wybór idzie za nią), a zatwierdzoną wartość pokazuje znacznik.
                selected={index === listbox.activeIndex}
                disabled={item.disabled}
                size={size}
              >
                <span className={`min-w-0 flex-1 ${optionTone(item, isSelected, placeholder)}`}>
                  {item.label}
                </span>
                {isSelected ? <CheckIcon className="text-ink shrink-0" /> : null}
              </ListboxOption>
            );
          })}
        </ListboxPopup>
        {/* Tylko widoczna wartość: wartość spoza opcji (np. miara usuniętego produktu) nie idzie
            do formularza, a pusta lista bez placeholdera nie wysyła nic, jak natywny `<select>`. */}
        {name && selected ? (
          <input type="hidden" name={name} value={selected.value} disabled={disabled} />
        ) : null}
      </div>
    </FieldFrame>
  );
}

/** Pozycja-placeholder szara, wybrana atramentem i pogrubiona. */
function optionTone(item: SelectOption, selected: boolean, placeholder: string | undefined) {
  const tone =
    placeholder !== undefined && item.value === "" ? "text-muted" : selected ? "text-ink" : "";
  return `${tone} ${selected ? "font-bold" : ""}`;
}
