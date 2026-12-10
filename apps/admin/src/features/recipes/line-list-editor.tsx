"use client";

import { useRowErrors } from "@sano/ui/form-hooks";
import { Button, fieldError, type FormState } from "@sano/ui";
import { useRef, useState } from "react";

/**
 * Skąd formularz bierze teksty: powtórzone pole `name` w `FormData` (kolejność = kolejność
 * wierszy, np. `step`) albo `onTextsChange` dla pól bez nazwy (np. kroki sekcji wysyłane w JSON).
 * `idPrefix` (początek id pól, unikalny na stronie) domyślnie równa się `name`, więc bez nazwy
 * jest wymagany.
 */
type LineListSource =
  | { name: string; idPrefix?: string; onTextsChange?: undefined }
  | { name?: undefined; idPrefix: string; onTextsChange: (texts: string[]) => void };

type LineListEditorProps = LineListSource & {
  /** Ścieżka błędów z use case'a, np. `steps` (błąd wiersza: `steps.2`). */
  errorPath: string;
  legend: string;
  hint?: string;
  /** Etykieta wiersza z numerem, np. „Krok 2”. */
  itemLabel: (n: number) => string;
  addLabel: string;
  emptyText: string;
  initial: readonly string[];
  /** Najwięcej wierszy (po osiągnięciu „Dodaj” znika) i znaków w wierszu. */
  maxRows: number;
  maxLength: number;
  state: FormState;
};

interface Row {
  key: number;
  text: string;
}

/**
 * Lista wierszy tekstu (kroki, wskazówki): dodaj, usuń, przesuń wyżej / niżej.
 * Pola kontrolowane, bo React 19 resetuje niekontrolowane pola po akcji formularza.
 */
export function LineListEditor({
  name,
  idPrefix,
  onTextsChange,
  errorPath,
  legend,
  hint,
  itemLabel,
  addLabel,
  emptyText,
  initial,
  maxRows,
  maxLength,
  state,
}: LineListEditorProps) {
  const { rowError, markLayoutChanged } = useRowErrors(state);
  const [rows, setRowsState] = useState<Row[]>(() => initial.map((text, key) => ({ key, text })));
  // Nowe wiersze liczone w zdarzeniu z `rows` z bieżącego renderu (jedna zmiana na zdarzenie),
  // żeby od razu powiadomić rodzica tymi samymi wierszami, bez efektu i bez updatera z efektem ubocznym.
  const setRows = (next: Row[]) => {
    setRowsState(next);
    onTextsChange?.(next.map((row) => row.text));
  };
  // Klucze nowych wierszy (stabilne przy usuwaniu i przesuwaniu); używany tylko w zdarzeniach.
  const nextKey = useRef(initial.length);
  // Nowy wiersz dostaje fokus, żeby od razu pisać (bez szukania pola myszką).
  const [focusKey, setFocusKey] = useState<number | null>(null);

  const move = (index: number, by: -1 | 1) => {
    markLayoutChanged();
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setRows(next);
  };

  const listError = fieldError(state, errorPath);

  return (
    <fieldset className="flex max-w-3xl flex-col gap-3">
      <legend className="mb-2 text-lg font-bold">{legend}</legend>
      {hint ? <p className="text-muted text-sm">{hint}</p> : null}
      {rows.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {rows.map((row, index) => {
            const id = `${idPrefix ?? name}-${row.key}`;
            const error = rowError(`${errorPath}.${index}`);
            const label = itemLabel(index + 1);
            return (
              <li key={row.key} className="grid grid-cols-[1fr_auto] items-start gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor={id} className="text-sm font-bold">
                    {label}
                  </label>
                  <textarea
                    id={id}
                    name={name}
                    rows={2}
                    maxLength={maxLength}
                    value={row.text}
                    autoFocus={row.key === focusKey}
                    onChange={(e) =>
                      setRows(
                        rows.map((r) => (r.key === row.key ? { ...r, text: e.target.value } : r)),
                      )
                    }
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className="border-line bg-sheet rounded-control aria-invalid:border-margin w-full min-w-0 resize-y border px-3 py-2 aria-invalid:border-2"
                  />
                  {error ? (
                    <p id={`${id}-error`} className="text-margin text-sm font-bold">
                      {error}
                    </p>
                  ) : null}
                </div>
                <div className="mt-6 flex gap-1">
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`${label}: przesuń wyżej`}
                    title="Przesuń wyżej"
                  >
                    ↑
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={index === rows.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`${label}: przesuń niżej`}
                    title="Przesuń niżej"
                  >
                    ↓
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => {
                      markLayoutChanged();
                      setRows(rows.filter((r) => r.key !== row.key));
                    }}
                    aria-label={`Usuń: ${label.toLowerCase()}`}
                  >
                    Usuń
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm">{emptyText}</p>
      )}
      {listError ? <p className="text-margin text-sm font-bold">{listError}</p> : null}
      {rows.length < maxRows ? (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const key = nextKey.current++;
              setFocusKey(key);
              setRows([...rows, { key, text: "" }]);
            }}
          >
            {addLabel}
          </Button>
        </div>
      ) : (
        <p className="text-muted text-sm">Osiągnięto limit: {maxRows}.</p>
      )}
    </fieldset>
  );
}
