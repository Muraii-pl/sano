"use client";

import { useRowErrors } from "@sano/ui/form-hooks";
import type {
  RecipeIngredientEditDto,
  RecipeProductOptionDto,
  SubstituteKcalDto,
} from "@sano/core";
import { formatGrams, formatKcal, formatMacro, formatPercent } from "@sano/core/format";
import {
  previewNutritionPerServing,
  previewSubstituteKcal,
  type NutritionPreview,
  type PreviewAmount,
} from "@sano/core/preview";
import { Button, WarningIcon, TextField, fieldError, type FormState } from "@sano/ui";
import { Combobox, Select } from "@sano/ui/select";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";

interface AmountRow {
  key: number;
  productId: string;
  grams: string;
  measureId: string;
}

interface IngredientRow extends AmountRow {
  substitutes: AmountRow[];
}

/** Liczba do pola tekstowego z polskim przecinkiem, bez zaokrąglania. */
function toInput(value: number): string {
  return String(value).replace(".", ",");
}

interface IngredientsEditorProps {
  products: readonly RecipeProductOptionDto[];
  initial: readonly RecipeIngredientEditDto[];
  /** Bieżąca wartość pola „Bazowa liczba porcji” (tekst), do makro na porcję. */
  baseServings: string;
  /** Limity list z core (po osiągnięciu przycisk „Dodaj” znika). */
  maxIngredients: number;
  maxSubstitutes: number;
  /** Próg ostrzeżenia kcal zamiennika z ustawień, w procentach. */
  substituteKcalTolerancePercent: number;
  state: FormState;
}

/**
 * Składniki z zamiennikami: produkt, gramy (dla bazowej liczby porcji), miara domowa produktu.
 * Cała lista idzie do zapisu jako JSON w ukrytym polu `ingredients` (zagnieżdżona lista), bo
 * zapis zastępuje składniki w całości. Reguły (produkt opublikowany, miara produktu) sprawdza
 * serwer i zwraca błędy ze ścieżkami wierszy.
 */
export function IngredientsEditor({
  products,
  initial,
  baseServings,
  maxIngredients,
  maxSubstitutes,
  substituteKcalTolerancePercent,
  state,
}: IngredientsEditorProps) {
  const { rowError, markLayoutChanged } = useRowErrors(state);
  const [rows, setRows] = useState<IngredientRow[]>(() => toRows(initial));
  // Klucze nowych wierszy (stabilne przy usuwaniu i przesuwaniu); używany tylko w zdarzeniach.
  // Zaczyna za kluczami wierszy początkowych, które `toRows` numeruje od 0.
  const nextKey = useRef(countRows(initial));
  const newKey = () => nextKey.current++;
  // Nowy składnik dostaje fokus na liście produktów, żeby od razu wybierać.
  const [focusKey, setFocusKey] = useState<number | null>(null);

  const updateRow = (key: number, change: (row: IngredientRow) => IngredientRow) =>
    setRows((current) => current.map((row) => (row.key === key ? change(row) : row)));

  const changeIngredient = (key: number, change: Partial<AmountRow>) =>
    updateRow(key, (row) => ({ ...row, ...change }));

  const changeSubstitute = (key: number, subKey: number, change: Partial<AmountRow>) =>
    updateRow(key, (row) => ({
      ...row,
      substitutes: row.substitutes.map((s) => (s.key === subKey ? { ...s, ...change } : s)),
    }));

  const move = (index: number, by: -1 | 1) => {
    markLayoutChanged();
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  };

  const listError = fieldError(state, "ingredients");
  // Podgląd liczy domena (przez `@sano/core/preview`), tutaj tylko wartości wybranych produktów.
  const amount = (row: AmountRow): PreviewAmount => ({
    nutritionPer100g: products.find((p) => p.id === row.productId)?.nutritionPer100g,
    grams: row.grams,
  });
  const nutrition = previewNutritionPerServing(rows.map(amount), baseServings);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-lg font-bold">Składniki</legend>
      <p className="text-muted max-w-3xl text-sm">
        Gramy dla bazowej liczby porcji, z przecinkiem, np. 2,5. Miara domowa jest tylko opisem (np.
        „sztuka”), gramy zostają źródłem prawdy. Zamienniki są tylko do podglądu w aplikacji i nie
        wchodzą do makro. Brakuje produktu? Dodaj go i opublikuj w{" "}
        <Link href="/produkty" className="text-ink font-bold underline underline-offset-4">
          produktach
        </Link>
        .
      </p>
      <input type="hidden" name="ingredients" value={JSON.stringify(rows.map(toInputRow))} />
      <NutritionSummary preview={nutrition} empty={rows.length === 0} />
      {rows.length > 0 ? (
        <ol className="flex flex-col gap-4">
          {rows.map((row, index) => {
            const path = `ingredients.${index}`;
            const label = `Składnik ${index + 1}`;
            return (
              <li
                key={row.key}
                className="border-line bg-sheet rounded-control flex flex-col gap-3 border p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold">{label}</h3>
                  <div className="flex gap-1">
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
                        setRows((current) => current.filter((r) => r.key !== row.key));
                      }}
                      aria-label={`Usuń: ${label.toLowerCase()}`}
                    >
                      Usuń
                    </Button>
                  </div>
                </div>
                {rowError(path) ? (
                  <p className="text-margin text-sm font-bold">{rowError(path)}</p>
                ) : null}
                <AmountFields
                  idPrefix={`ingredient-${row.key}`}
                  labelPrefix={label}
                  row={row}
                  products={products}
                  path={path}
                  rowError={rowError}
                  autoFocus={row.key === focusKey}
                  onChange={(change) => changeIngredient(row.key, change)}
                />
                <div className="border-line ml-6 flex flex-col gap-3 border-l-2 pl-4">
                  {row.substitutes.map((substitute, subIndex) => {
                    const subLabel = `${label}, zamiennik ${subIndex + 1}`;
                    return (
                      <div key={substitute.key} className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-3">
                          <h4 className="text-sm font-bold">Zamiennik {subIndex + 1}</h4>
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => {
                              markLayoutChanged();
                              updateRow(row.key, (r) => ({
                                ...r,
                                substitutes: r.substitutes.filter((s) => s.key !== substitute.key),
                              }));
                            }}
                            aria-label={`Usuń: ${subLabel.toLowerCase()}`}
                          >
                            Usuń
                          </Button>
                        </div>
                        <AmountFields
                          idPrefix={`substitute-${substitute.key}`}
                          labelPrefix={subLabel}
                          row={substitute}
                          products={products}
                          path={`${path}.substitutes.${subIndex}`}
                          rowError={rowError}
                          // Jak przy składniku: nowy zamiennik od razu z fokusem w polu produktu.
                          autoFocus={substitute.key === focusKey}
                          onChange={(change) => changeSubstitute(row.key, substitute.key, change)}
                        />
                        <SubstituteKcalWarning
                          check={previewSubstituteKcal(
                            amount(row),
                            amount(substitute),
                            substituteKcalTolerancePercent,
                          )}
                        />
                      </div>
                    );
                  })}
                  {fieldError(state, `${path}.substitutes`) ? (
                    <p className="text-margin text-sm font-bold">
                      {fieldError(state, `${path}.substitutes`)}
                    </p>
                  ) : null}
                  {row.substitutes.length < maxSubstitutes ? (
                    <div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const key = newKey();
                          setFocusKey(key);
                          updateRow(row.key, (r) => ({
                            ...r,
                            substitutes: [
                              ...r.substitutes,
                              { key, productId: "", grams: "", measureId: "" },
                            ],
                          }));
                        }}
                        aria-label={`${label}: dodaj zamiennik`}
                      >
                        Dodaj zamiennik
                      </Button>
                    </div>
                  ) : (
                    <p className="text-muted text-sm">
                      Osiągnięto limit zamienników: {maxSubstitutes}.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm">Brak składników. Do publikacji potrzebny co najmniej jeden.</p>
      )}
      {listError ? <p className="text-margin text-sm font-bold">{listError}</p> : null}
      {rows.length < maxIngredients ? (
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const key = newKey();
              setFocusKey(key);
              setRows((current) => [
                ...current,
                { key, productId: "", grams: "", measureId: "", substitutes: [] },
              ]);
            }}
          >
            Dodaj składnik
          </Button>
        </div>
      ) : (
        <p className="text-muted text-sm">Osiągnięto limit składników: {maxIngredients}.</p>
      )}
    </fieldset>
  );
}

/** Zapisane składniki → wiersze edytora z kluczami 0, 1, 2… (składniki i zamienniki razem). */
function toRows(initial: readonly RecipeIngredientEditDto[]): IngredientRow[] {
  let key = 0;
  return initial.map((ingredient) => ({
    key: key++,
    productId: ingredient.productId,
    grams: toInput(ingredient.grams),
    measureId: ingredient.measureId ?? "",
    substitutes: ingredient.substitutes.map((substitute) => ({
      key: key++,
      productId: substitute.productId,
      grams: toInput(substitute.grams),
      measureId: substitute.measureId ?? "",
    })),
  }));
}

function countRows(initial: readonly RecipeIngredientEditDto[]): number {
  return initial.reduce((sum, ingredient) => sum + 1 + ingredient.substitutes.length, 0);
}

/** Stan wiersza → wejście use case'a (bez kluczy i ostrzeżeń; liczby jako tekst z formularza). */
function toInputRow(row: IngredientRow) {
  return {
    productId: row.productId,
    grams: row.grams,
    measureId: row.measureId,
    substitutes: row.substitutes.map((s) => ({
      productId: s.productId,
      grams: s.grams,
      measureId: s.measureId,
    })),
  };
}

interface AmountFieldsProps {
  idPrefix: string;
  /** Początek dostępnych nazw pól, np. „Składnik 2” → „Składnik 2: produkt”. */
  labelPrefix: string;
  row: AmountRow;
  products: readonly RecipeProductOptionDto[];
  /** Ścieżka błędów, np. `ingredients.1` albo `ingredients.1.substitutes.0`. */
  path: string;
  /** Błąd pola wiersza po ścieżce (schowany po zmianie układu wierszy, patrz `useRowErrors`). */
  rowError: (path: string) => string | undefined;
  autoFocus?: boolean;
  onChange: (change: Partial<AmountRow>) => void;
}

/** Produkt, gramy i miara jednego wiersza (składnik albo zamiennik). */
function AmountFields({
  idPrefix,
  labelPrefix,
  row,
  products,
  path,
  rowError,
  autoFocus,
  onChange,
}: AmountFieldsProps) {
  const product = products.find((p) => p.id === row.productId);
  // Do wyboru tylko opublikowane; archiwalny (albo szkic), który wiersz już ma, zostaje
  // w tym wierszu, żeby edycja nie wymuszała wymiany (serwer pilnuje, by nie trafił gdzie indziej).
  const productOptions = useMemo(
    () =>
      products
        .filter((p) => p.selectable || p.id === row.productId)
        .map((p) => ({
          value: p.id,
          label: `${p.name} (${formatKcal(p.nutritionPer100g.kcal)}/100 g)${p.selectable ? "" : `, ${p.status === "ARCHIVED" ? "archiwalny" : "szkic"}`}`,
          // Szukamy po samej nazwie: dopiski („kcal/100 g”, „szkic”) pasowałyby do wszystkiego.
          searchText: p.name,
        })),
    [products, row.productId],
  );
  const measureOptions = (product?.measures ?? []).map((m) => ({
    value: m.id,
    label: `${m.name} (${formatGrams(m.grams)})`,
  }));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_9rem_14rem] items-start gap-3">
      {/* Lista z wyszukiwaniem: produktów jest dużo, wpisany fragment nazwy zawęża listę. */}
      <Combobox
        id={`${idPrefix}-product`}
        label={
          <span>
            Produkt<span className="sr-only"> ({labelPrefix})</span>
          </span>
        }
        placeholder="Wpisz nazwę produktu…"
        options={productOptions}
        value={row.productId}
        autoFocus={autoFocus}
        // Miara należy do produktu: po zmianie produktu (także wyczyszczeniu) stara nie ma sensu.
        onValueChange={(productId) => onChange({ productId, measureId: "" })}
        error={rowError(`${path}.productId`)}
      />
      <TextField
        id={`${idPrefix}-grams`}
        label={
          <span>
            Gramy<span className="sr-only"> ({labelPrefix})</span>
          </span>
        }
        suffix="g"
        inputMode="decimal"
        autoComplete="off"
        value={row.grams}
        onChange={(e) => onChange({ grams: e.target.value })}
        error={rowError(`${path}.grams`)}
      />
      <Select
        id={`${idPrefix}-measure`}
        label={
          <span>
            Miara domowa<span className="sr-only"> ({labelPrefix})</span>
          </span>
        }
        placeholder={product ? "Bez miary (same gramy)" : "Najpierw produkt"}
        options={measureOptions}
        value={row.measureId}
        disabled={!product || measureOptions.length === 0}
        onValueChange={(measureId) => onChange({ measureId })}
        error={rowError(`${path}.measureId`)}
      />
    </div>
  );
}

const SUBSTITUTE_KCAL_TITLE = "Inna kaloryczność niż składnik";

/** Ostrzeżenie, nie blokada: zamiennik nie wpływa na makro, ale admin powinien to zauważyć. */
function SubstituteKcalWarning({ check }: { check: SubstituteKcalDto | null }) {
  // Niepełny wiersz (brak produktu albo gramów) albo podobne kcal: nic do pokazania.
  const show = check !== null && !check.similar;
  return (
    <>
      {/*
        Region ogłaszany stale w DOM i tylko z tytułem (jak `KcalWarning` produktu): czytniki pomijają
        region, który pojawia się od razu z treścią, a liczby zmieniają się z każdym klawiszem.
      */}
      <p role="status" className="sr-only">
        {show ? SUBSTITUTE_KCAL_TITLE : ""}
      </p>
      {show ? (
        <p className="text-margin flex items-start gap-1 text-sm">
          <WarningIcon className="mt-0.5 shrink-0" />
          <span>
            <strong aria-hidden="true">{SUBSTITUTE_KCAL_TITLE}:</strong> zamiennik{" "}
            {formatKcal(check.substituteKcal)}, składnik {formatKcal(check.ingredientKcal)} (
            {check.deviation === null
              ? "składnik ma 0 kcal"
              : `różnica ${formatPercent(check.deviation)}`}
            , próg {formatPercent(check.tolerancePercent / 100)}).
          </span>
        </p>
      ) : null}
    </>
  );
}

/**
 * Makro na porcję na bieżąco: ta sama reguła co w aplikacji (domena), bez zamienników.
 * Niepełne wiersze są pomijane; bez poprawnej liczby porcji nie ma przez co dzielić.
 */
function NutritionSummary({
  preview,
  empty,
}: {
  preview: NutritionPreview | null;
  empty: boolean;
}) {
  const values = preview
    ? [
        { label: "Kalorie", value: formatKcal(preview.perServing.kcal) },
        { label: "Białko", value: formatMacro(preview.perServing.protein) },
        { label: "Tłuszcze", value: formatMacro(preview.perServing.fat) },
        { label: "Węglowodany", value: formatMacro(preview.perServing.carbs) },
      ]
    : [];
  return (
    <section
      aria-labelledby="recipe-nutrition"
      className="border-line flex max-w-2xl flex-col gap-2 border-l-4 py-1 pl-3"
    >
      <h3 id="recipe-nutrition" className="font-bold">
        Na porcję (bez zamienników)
      </h3>
      {preview ? (
        <>
          {/* Czytnik ogłasza same wartości po edycji gramów (bez nagłówka i bez fokusu). */}
          <dl aria-live="polite" aria-atomic="true" className="grid grid-cols-4 gap-4">
            {values.map((v) => (
              <div key={v.label} className="flex flex-col">
                <dt className="text-muted text-sm font-bold">{v.label}</dt>
                <dd className="text-lg font-bold tabular-nums">{v.value}</dd>
              </div>
            ))}
          </dl>
          {preview.skipped > 0 ? (
            <p className="text-muted text-sm">
              Pominięte niepełne wiersze (bez produktu albo gramów): {preview.skipped}.
            </p>
          ) : empty ? (
            <p className="text-muted text-sm">Dodaj składniki, żeby policzyć makro.</p>
          ) : null}
        </>
      ) : (
        <p className="text-muted text-sm">
          Podaj poprawną bazową liczbę porcji, żeby policzyć makro.
        </p>
      )}
    </section>
  );
}
