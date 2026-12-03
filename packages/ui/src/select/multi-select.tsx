"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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

const NONE: readonly string[] = [];

export interface MultiSelectProps {
  id: string;
  label: ReactNode;
  /** Pozycje listy. Wartości (`value`) muszą być unikalne. */
  options: readonly SelectOption[];
  /**
   * Nazwa pola w FormData: jeden ukryty `<input>` na każdą wybraną wartość, czyli to samo co
   * grupa checkboxów o jednej nazwie (`formData.getAll(name)`). Nic nie wybrano = brak pola.
   * Trafiają tylko wartości obecne w `options`, w kolejności opcji.
   */
  name?: string;
  /** Wartości kontrolowane. Razem z `onValueChange`. */
  value?: readonly string[];
  defaultValue?: readonly string[];
  /** Zmiana przez użytkownika. Ukryty input nie emituje `change`: reaguj na zmianę tutaj. */
  onValueChange?: (value: string[]) => void;
  /** Tekst pola, gdy nic nie wybrano. */
  placeholder?: string;
  /** Tekst pola, gdy coś wybrano. Domyślnie nazwy wybranych pozycji po przecinku. */
  summary?: (selected: readonly SelectOption[]) => string;
  error?: string;
  hint?: ReactNode;
  hideLabel?: boolean;
  disabled?: boolean;
  /**
   * Pole wymagane: wysyłka bez wyboru zatrzymuje formularz, pokazuje `requiredMessage` i daje
   * polu fokus. Walidację (np. „co najmniej jedna grupa”) i tak powtarza Server Action.
   */
  required?: boolean;
  /** Komunikat pustego pola wymaganego, np. „Wybierz co najmniej jedną grupę.” */
  requiredMessage?: string;
  autoFocus?: boolean;
  /** `lg` (44 px) w aplikacji na telefon (`apps/web`); domyślnie `md`. */
  size?: SelectSize;
  className?: string;
}

/**
 * Lista wielokrotnego wyboru (np. grupy przepisu). Kliknięcie, Enter lub Spacja przełącza
 * pozycję i lista zostaje otwarta; Escape, Tab albo kliknięcie obok ją zamyka. Pole pokazuje
 * i wysyła tylko wartości obecne w opcjach, zawsze w kolejności opcji, nie w kolejności klikania.
 * Wartość spoza opcji (np. usunięta grupa) przepada przy wysyłce, tak jak odznaczony checkbox.
 */
export function MultiSelect({
  id,
  label,
  options,
  name,
  value,
  defaultValue = NONE,
  onValueChange,
  placeholder = "Wybierz…",
  summary = defaultSummary,
  error,
  hint,
  hideLabel,
  disabled,
  required,
  requiredMessage = "Wybierz co najmniej jedną pozycję.",
  autoFocus,
  size = "md",
  className,
}: MultiSelectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Komunikat dla czytnika po przełączeniu pozycji: zmiana `aria-selected` na aktywnej pozycji
  // nie zawsze jest ogłaszana (NVDA, VoiceOver).
  const [announcement, setAnnouncement] = useState("");

  const [current, setCurrent, resetCurrent] = useControllable<readonly string[]>(
    value,
    defaultValue,
    onValueChange as ((next: readonly string[]) => void) | undefined,
  );
  const chosen = useMemo(() => new Set(current), [current]);
  const selectedOptions = useMemo(
    () => uniqueByValue(options.filter((option) => chosen.has(option.value))),
    [options, chosen],
  );

  const initialIndex = useCallback(
    () => options.findIndex((option) => chosen.has(option.value)),
    [options, chosen],
  );
  const onPick = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option) return;
      const toggledOn = !chosen.has(option.value);
      // Z widocznych opcji, bez powtórzeń: wartości spoza opcji nie przeżywają przełączenia,
      // ale też nie były widoczne ani wysyłane.
      const next = [
        ...new Set(
          options
            .map((o) => o.value)
            .filter((v) => (v === option.value ? toggledOn : chosen.has(v))),
        ),
      ];
      setCurrent(next);
      setAnnouncement(`${option.label}: ${toggledOn ? "zaznaczono" : "odznaczono"}`);
    },
    [options, chosen, setCurrent],
  );
  const listbox = useListbox({
    id,
    items: options,
    disabled,
    initialIndex,
    onPick,
    multiple: true,
    rootRef,
    listRef,
  });

  useFormReset(rootRef, () => resetCurrent(defaultValue));

  useEffect(() => {
    if (autoFocus) triggerRef.current?.focus();
    // Tylko przy montowaniu, jak natywny `autoFocus`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const missing = useRequired(rootRef, {
    required,
    disabled,
    isEmpty: selectedOptions.length === 0,
  });
  // Komunikat pustego pola ma pierwszeństwo: jest świeższy niż błąd z ostatniej wysyłki.
  const shownError = missing ? requiredMessage : error;

  const onLabelClick = () => {
    if (!disabled) triggerRef.current?.focus();
  };

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const count = selectedOptions.length;
  const text =
    count > 0 ? summary(selectedOptions) : options.length === 0 ? EMPTY_LABEL : placeholder;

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
          <span className={`min-w-0 truncate ${count === 0 ? "text-muted" : ""}`}>{text}</span>
          {count > 1 ? (
            // Licznik, bo przy wielu pozycjach tekst pola zostaje ucięty wielokropkiem.
            <span className="bg-ink-soft text-ink rounded-control shrink-0 px-1.5 text-sm font-bold">
              <span className="sr-only">wybrano </span>
              {count}
            </span>
          ) : null}
          <ChevronDownIcon className={CHEVRON_CLASS} />
        </div>
        <ListboxPopup listbox={listbox} listRef={listRef} multiple>
          {options.map((option, index) => {
            const isSelected = chosen.has(option.value);
            return (
              <ListboxOption
                key={`${index}:${option.value}`}
                listbox={listbox}
                index={index}
                selected={isSelected}
                disabled={option.disabled}
                size={size}
              >
                <span
                  aria-hidden="true"
                  className={`rounded-check flex size-4 shrink-0 items-center justify-center border text-xs ${
                    isSelected ? "border-ink bg-ink text-paper" : "border-muted bg-sheet"
                  }`}
                >
                  {isSelected ? <CheckIcon strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">{option.label}</span>
              </ListboxOption>
            );
          })}
        </ListboxPopup>
        <span className="sr-only" aria-live="polite">
          {announcement}
        </span>
        {name
          ? selectedOptions.map((option) => (
              <input
                key={option.value}
                type="hidden"
                name={name}
                value={option.value}
                disabled={disabled}
              />
            ))
          : null}
      </div>
    </FieldFrame>
  );
}

function defaultSummary(selected: readonly SelectOption[]): string {
  return selected.map((option) => option.label).join(", ");
}

/** Pierwsza opcja dla każdej wartości (opcje o powtórzonej wartości liczą się raz). */
function uniqueByValue(options: readonly SelectOption[]): SelectOption[] {
  const seen = new Set<string>();
  return options.filter((option) => {
    if (seen.has(option.value)) return false;
    seen.add(option.value);
    return true;
  });
}
