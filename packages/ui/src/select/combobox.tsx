"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { CheckIcon, ChevronDownIcon } from "../icons";
import { FieldFrame, ListboxOption, ListboxPopup, describedBy, type SelectSize } from "./parts";
import type { SelectOption } from "./types";
import { useControllable, useFormReset } from "./use-controllable";
import { useListbox } from "./use-listbox";
import { useRequired } from "./use-required";
import { normalizeForSearch, resultsLabel } from "./normalize";

export interface ComboboxProps {
  id: string;
  label: ReactNode;
  /** Pozycje listy. Wartości (`value`) muszą być unikalne. */
  options: readonly SelectOption[];
  /** Nazwa pola w FormData (ukryty `<input>`): tylko wartość wybranej pozycji z `options`. */
  name?: string;
  /** Wartość kontrolowana (`""` = nic nie wybrano). Razem z `onValueChange`. */
  value?: string;
  /** Wartość początkowa pola niekontrolowanego. */
  defaultValue?: string;
  /** Wybór pozycji albo wyczyszczenie pola (`""`). Ukryty input nie emituje `change`. */
  onValueChange?: (value: string) => void;
  /** Podpowiedź w pustym polu tekstowym, np. „Wpisz nazwę produktu…”. */
  placeholder?: string;
  /** Tekst listy, gdy nic nie pasuje do wpisanego tekstu. */
  noResultsText?: string;
  error?: string;
  hint?: ReactNode;
  hideLabel?: boolean;
  disabled?: boolean;
  /** Wysyłka bez wyboru zatrzymuje formularz i pokazuje `requiredMessage` (jak w `Select`). */
  required?: boolean;
  requiredMessage?: string;
  autoFocus?: boolean;
  /** `lg` (44 px) w aplikacji na telefon (`apps/web`); domyślnie `md`. */
  size?: SelectSize;
  className?: string;
}

/**
 * Lista z wyszukiwaniem (WAI-ARIA „combobox” z `aria-autocomplete="list"`), np. produkt
 * w składniku przepisu, gdy pozycji jest dużo. Wpisany tekst zawęża listę po fragmencie nazwy
 * (bez polskich znaków i wielkości liter), strzałki wybierają pozycję, Enter zatwierdza, Escape
 * zamyka listę i przywraca nazwę wybranej pozycji. Tab zatwierdza podświetloną pozycję (jak
 * w `Select`), a wyjście z pola bez niej przywraca nazwę; wyczyszczony tekst czyści wybór
 * (Enterem albo wyjściem z pola). Czytnik słyszy liczbę wyników (`aria-live`). Wartość idzie do
 * formularza przez ukryty `<input name>`. Szuka po `searchText` opcji (domyślnie `label`).
 *
 * Przed użyciem w `apps/web` (telefon) sprawdź: lista liczy miejsce z layout viewport, więc na iOS
 * może się otworzyć pod klawiaturą ekranową; pole potrzebuje `text-base` (iOS przybliża stronę
 * przy fokusie w tekście < 16 px), a szewron ma cel dotyku < 44 px.
 */
export function Combobox({
  id,
  label,
  options,
  name,
  value,
  defaultValue = "",
  onValueChange,
  placeholder,
  noResultsText = "Brak pasujących pozycji",
  error,
  hint,
  hideLabel,
  disabled,
  required,
  requiredMessage = "Wybierz pozycję",
  autoFocus,
  size = "md",
  className,
}: ComboboxProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [current, setCurrent, resetCurrent] = useControllable(value, defaultValue, onValueChange);
  const selected = options.find((option) => option.value === current);
  // Wpisany tekst; `null` = pole pokazuje nazwę wybranej pozycji (nikt nie pisze).
  const [query, setQuery] = useState<string | null>(null);
  // Wartość zmieniona z zewnątrz w trakcie pisania (np. reset wiersza): pole wraca do jej nazwy.
  const [shownValue, setShownValue] = useState(current);
  if (shownValue !== current) {
    setShownValue(current);
    if (query !== null) setQuery(null);
  }

  // Znormalizowany tekst każdej opcji liczony raz na listę opcji, nie przy każdym znaku.
  const searchIndex = useMemo(
    () => options.map((option) => normalizeForSearch(option.searchText ?? option.label)),
    [options],
  );
  const filterBy = useCallback(
    (text: string | null) => {
      const needle = normalizeForSearch(text ?? "");
      if (needle === "") return options;
      return options.filter((_, index) => searchIndex[index]!.includes(needle));
    },
    [options, searchIndex],
  );
  const items = useMemo(() => filterBy(query), [filterBy, query]);
  const selectedIndex = items.findIndex((item) => item.value === selected?.value);

  const initialIndex = useCallback(() => selectedIndex, [selectedIndex]);
  const onPick = useCallback(
    (index: number) => {
      const next = items[index];
      if (!next) return;
      setQuery(null);
      if (next.value !== current) setCurrent(next.value);
    },
    [items, current, setCurrent],
  );
  const listbox = useListbox({
    id,
    items,
    disabled,
    initialIndex,
    onPick,
    rootRef,
    listRef,
    editable: true,
    // Id pozycji z wartości, nie z indeksu: po zawężeniu listy ten sam id nie wskazuje innej
    // pozycji, więc czytnik ogłasza zmianę aktywnej pozycji.
    optionKey: (index) => items[index]?.value,
  });

  useFormReset(rootRef, () => {
    setQuery(null);
    resetCurrent(defaultValue);
  });

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
    // Tylko przy montowaniu, jak natywny `autoFocus`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const missing = useRequired(rootRef, { required, disabled, isEmpty: !selected });
  const shownError = missing ? requiredMessage : error;

  /**
   * Wpisywanie: nowa lista pozycji, aktywna pierwsza wybieralna. Pusty tekst niczego nie
   * podświetla: Enter albo wyjście z pola czyszczą wtedy wybór, a nie wybierają pierwszej pozycji.
   */
  const onInput = (text: string) => {
    setQuery(text);
    const first =
      normalizeForSearch(text) === "" ? -1 : filterBy(text).findIndex((option) => !option.disabled);
    if (listbox.open) listbox.highlight(first);
    else listbox.openAt(first);
  };

  /** Koniec edycji: pusty tekst czyści wybór, każdy inny wraca do nazwy wybranej pozycji. */
  const commitQuery = () => {
    if (query !== null && query.trim() === "" && current !== "") setCurrent("");
    setQuery(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Kompozycja tekstu (IME, podpowiedzi klawiatury ekranowej): Enter zatwierdza tekst, nie wybór.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && listbox.open && listbox.activeIndex < 0) {
      // Nic nie podświetlone (pusty tekst albo brak wyników): koniec edycji bez wysyłki formularza.
      event.preventDefault();
      listbox.close();
      commitQuery();
      return;
    }
    if (event.key === "Tab" && listbox.open && query !== null && listbox.activeIndex >= 0) {
      // Jak w `Select`: Tab zatwierdza podświetloną pozycję i przechodzi dalej (bez preventDefault).
      listbox.pick(listbox.activeIndex);
      return;
    }
    if (event.key === "Escape" && (listbox.open || query !== null)) {
      // Zatrzymujemy, żeby Escape nie zamknął przy okazji okna dialogowego wokół pola.
      event.preventDefault();
      event.stopPropagation();
      setQuery(null);
      listbox.close();
      return;
    }
    listbox.onTriggerKeyDown(event);
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
    listbox.onRootBlur(event);
    commitQuery();
  };

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <FieldFrame
      listbox={listbox}
      onLabelClick={() => inputRef.current?.focus()}
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      hintId={hintId}
      error={shownError}
      errorAlert={missing}
      errorId={errorId}
      className={className}
    >
      <div ref={rootRef} className="relative" onBlur={onBlur}>
        <div
          className={
            "border-line bg-sheet rounded-control hover:border-muted flex w-full min-w-0 items-center gap-2 border px-2 " +
            "focus-within:outline-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-solid " +
            "has-[input[aria-invalid=true]]:border-margin has-[input:disabled]:opacity-40 has-[input[aria-invalid=true]]:border-2 " +
            (size === "lg" ? "min-h-11" : "min-h-9")
          }
        >
          <input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-labelledby={listbox.labelId}
            aria-expanded={listbox.open}
            // Lista istnieje w DOM tylko po rozwinięciu: wskazujemy ją tylko wtedy.
            aria-controls={listbox.open ? listbox.listId : undefined}
            aria-activedescendant={
              listbox.activeIndex >= 0 ? listbox.optionId(listbox.activeIndex) : undefined
            }
            aria-invalid={shownError ? true : undefined}
            aria-describedby={describedBy(hint, hintId, shownError, errorId)}
            aria-required={required || undefined}
            // Znacznik dla `use-required`: fokus dostaje pierwsze takie pole w dokumencie.
            data-required-missing={missing ? "" : undefined}
            disabled={disabled}
            placeholder={placeholder}
            value={query ?? selected?.label ?? ""}
            onChange={(event) => onInput(event.target.value)}
            onClick={(event) => {
              // Zaznaczony tekst: wpisywanie zastępuje nazwę wybranej pozycji, nie dopisuje do niej.
              if (query === null) event.currentTarget.select();
              if (!listbox.open) listbox.openAtSelected();
            }}
            onKeyDown={onKeyDown}
            // Obramowanie fokusu rysuje ramka pola (`focus-within`), nie sam tekst.
            className="placeholder:text-muted min-w-0 flex-1 bg-transparent py-1 outline-none"
          />
          {/* Szewron tylko dla myszy: przełącza listę bez zabierania fokusu z pola. */}
          <span
            aria-hidden="true"
            onMouseDown={(event) => {
              event.preventDefault();
              if (disabled) return;
              inputRef.current?.focus();
              listbox.toggle();
            }}
            className={disabled ? "cursor-default" : "cursor-pointer"}
          >
            <ChevronDownIcon
              className={`text-muted shrink-0 transition-transform ${listbox.open ? "rotate-180" : ""}`}
            />
          </span>
        </div>
        <ListboxPopup listbox={listbox} listRef={listRef}>
          {items.length > 0 ? (
            items.map((item, index) => (
              <ListboxOption
                key={`${index}:${item.value}`}
                listbox={listbox}
                index={index}
                // Jak w `Select`: `aria-selected` ma aktywna pozycja.
                selected={index === listbox.activeIndex}
                disabled={item.disabled}
                size={size}
              >
                <span
                  className={`min-w-0 flex-1 ${item.value === selected?.value ? "text-ink font-bold" : ""}`}
                >
                  {item.label}
                </span>
                {item.value === selected?.value ? (
                  <CheckIcon className="text-ink shrink-0" />
                ) : null}
              </ListboxOption>
            ))
          ) : (
            // Nie pozycja do wyboru: tylko informacja (ogłasza ją region `aria-live` niżej).
            <li role="presentation" className="text-muted px-3 py-2">
              {noResultsText}
            </li>
          )}
        </ListboxPopup>
        {/* Liczba wyników po wpisaniu tekstu: zmiana listy nie jest ogłaszana sama z siebie. */}
        <span className="sr-only" aria-live="polite">
          {listbox.open && query !== null
            ? items.length > 0
              ? resultsLabel(items.length)
              : noResultsText
            : ""}
        </span>
        {name && selected ? (
          <input type="hidden" name={name} value={selected.value} disabled={disabled} />
        ) : null}
      </div>
    </FieldFrame>
  );
}
