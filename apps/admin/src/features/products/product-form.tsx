"use client";

import { submitWithoutReset } from "@sano/ui/form-hooks";
import type { MeasureUnitDto, ProductDetailsDto } from "@sano/core";
import { previewProductKcal } from "@sano/core/preview";
import { Button, IDLE, TextField, fieldError, type FormState } from "@sano/ui";
import { Select } from "@sano/ui/select";
import { useActionState, useRef, useState } from "react";
import { DictionaryLink, useDictionaryOnReturn } from "@/features/forms/dictionary-link";
import { createProductAction, loadMeasureUnitsAction, updateProductAction } from "./actions";
import { KcalWarning } from "./kcal-warning";

export interface ProductFormLimits {
  nameMaxLength: number;
}

interface ProductFormProps {
  /** Brak = nowy produkt (szkic). */
  product?: ProductDetailsDto;
  limits: ProductFormLimits;
  /** Słownik miar do listy wyboru. */
  units: MeasureUnitDto[];
  /** Próg ostrzeżenia kcal produktu z ustawień, w procentach. */
  kcalTolerancePercent: number;
  /** Po utworzeniu (`?dodano=1`): potwierdzenie do pierwszego zapisu (adres zostaje, komunikat nie). */
  justCreated?: boolean;
}

/**
 * Formularz produktu (tworzenie i edycja szkicu). Walidacja i reguły są w use case'ach:
 * formularz pokazuje błędy z serwera przy polach (`noValidate`, żeby komunikaty były jedne, po polsku).
 */
export function ProductForm({
  product,
  limits,
  units,
  kcalTolerancePercent,
  justCreated = false,
}: ProductFormProps) {
  const action = product ? updateProductAction.bind(null, product.id) : createProductAction;
  const [state, formAction, pending] = useActionState(action, IDLE);
  // Słownik miar odświeżany po powrocie do karty (np. po dodaniu miary w nowej karcie).
  const liveUnits = useDictionaryOnReturn(units, loadMeasureUnitsAction);

  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      noValidate
      className="flex flex-col gap-6"
    >
      {justCreated && state.status === "idle" ? (
        <p role="status" className="border-ink border-l-4 py-1 pl-3 font-bold">
          Dodano produkt jako szkic. Do przepisów trafi dopiero po publikacji.
        </p>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      {/*
        Klucz z zapisanych danych: po udanym zapisie (refresh) pola startują od stanu z bazy,
        np. nowe miary mają już id. Po błędzie dane się nie zmieniają, więc wpisane wartości zostają.
      */}
      <ProductFields
        key={product ? fieldsKey(product) : "new"}
        product={product}
        state={state}
        limits={limits}
        units={liveUnits}
        kcalTolerancePercent={kcalTolerancePercent}
      />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Zapisywanie…" : product ? "Zapisz zmiany" : "Dodaj jako szkic"}
        </Button>
        <p role="status" className="text-sm font-bold">
          {state.status === "saved" && !pending ? state.message : ""}
        </p>
      </div>
    </form>
  );
}

function fieldsKey(product: ProductDetailsDto): string {
  return JSON.stringify([product.name, product.nutritionPer100g, product.measures]);
}

interface MeasureRow {
  key: number;
  id?: string;
  unitId: string;
  grams: string;
}

/** Liczba do pola tekstowego z polskim przecinkiem, bez zaokrąglania. */
function toInput(value: number | undefined): string {
  return value === undefined ? "" : String(value).replace(".", ",");
}

const MACROS = [
  { name: "kcal", label: "Kalorie", unit: "kcal" },
  { name: "protein", label: "Białko", unit: "g" },
  { name: "fat", label: "Tłuszcze", unit: "g" },
  { name: "carbs", label: "Węglowodany", unit: "g" },
] as const;

function ProductFields({
  product,
  state,
  limits,
  units,
  kcalTolerancePercent,
}: {
  product?: ProductDetailsDto;
  state: FormState;
  limits: ProductFormLimits;
  units: MeasureUnitDto[];
  kcalTolerancePercent: number;
}) {
  const unitOptions = units.map((u) => ({ value: u.id, label: u.name }));
  const unitName = (id: string) => units.find((u) => u.id === id)?.name;
  // Pola kontrolowane: React 19 resetuje niekontrolowane pola formularza po akcji,
  // a po błędzie walidacji wpisane wartości muszą zostać.
  const [name, setName] = useState(product?.name ?? "");
  const [macros, setMacros] = useState<Record<(typeof MACROS)[number]["name"], string>>({
    kcal: toInput(product?.nutritionPer100g.kcal),
    protein: toInput(product?.nutritionPer100g.protein),
    fat: toInput(product?.nutritionPer100g.fat),
    carbs: toInput(product?.nutritionPer100g.carbs),
  });
  const [measures, setMeasures] = useState<MeasureRow[]>(() =>
    (product?.measures ?? []).map((m, index) => ({
      key: index,
      id: m.id,
      unitId: m.unitId,
      grams: toInput(m.grams),
    })),
  );
  // Klucze nowych wierszy (stabilne przy usuwaniu ze środka listy); używany tylko w zdarzeniach.
  const nextKey = useRef(product?.measures.length ?? 0);

  const updateMeasure = (key: number, change: Partial<MeasureRow>) =>
    setMeasures((rows) => rows.map((row) => (row.key === key ? { ...row, ...change } : row)));

  // Bez ostrzeżenia „miara używana w przepisach”: edytować można tylko szkic, a szkic nie trafia do przepisów.
  const removeMeasure = (row: MeasureRow) =>
    setMeasures((rows) => rows.filter((r) => r.key !== row.key));

  return (
    <>
      <TextField
        id="product-name"
        name="name"
        label="Nazwa"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldError(state, "name")}
        maxLength={limits.nameMaxLength}
        autoComplete="off"
        className="max-w-xl"
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-bold">Wartości odżywcze na 100 g</legend>
        <p className="text-muted text-sm">Liczby możesz wpisać z przecinkiem, np. 2,5.</p>
        <div className="grid max-w-3xl grid-cols-4 gap-4">
          {MACROS.map((macro) => (
            <TextField
              key={macro.name}
              id={`product-${macro.name}`}
              name={macro.name}
              label={macro.label}
              suffix={macro.unit}
              inputMode="decimal"
              autoComplete="off"
              value={macros[macro.name]}
              onChange={(e) => setMacros((m) => ({ ...m, [macro.name]: e.target.value }))}
              error={fieldError(state, macro.name)}
            />
          ))}
        </div>
        {/* Na żywo z pól (domena przez `@sano/core/preview`), nie z zapisanych wartości. */}
        <KcalWarning check={previewProductKcal(macros, kcalTolerancePercent)} variant="live" />
      </fieldset>

      <fieldset className="flex max-w-xl flex-col gap-3">
        <legend className="mb-2 text-lg font-bold">Miary domowe</legend>
        <p className="text-muted text-sm">
          Np. „sztuka = 55 g”. W przepisie miara jest tylko opisem, gramy zostają źródłem prawdy.
          Brakuje miary na liście? Dodaj ją w{" "}
          <DictionaryLink href="/miary">słowniku miar</DictionaryLink>.
        </p>
        {measures.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {measures.map((row, index) => (
              <li key={row.key} className="grid grid-cols-[1fr_8rem_auto] items-start gap-3">
                <input type="hidden" name="measureId" value={row.id ?? ""} />
                {/* Własne pole zamiast `name` na `Select`: akcja paruje `measureUnitId`, `measureId`
                    i `measureGrams` po indeksie, więc każdy wiersz musi wysłać wartość, także pustą.
                    `Select` nie wysyła nic dla wartości spoza listy (np. miara usunięta ze słownika),
                    co przesunęłoby kolejne wiersze; tu taki wiersz wysyła `""` → „Wybierz miarę”. */}
                <input
                  type="hidden"
                  name="measureUnitId"
                  value={unitOptions.some((o) => o.value === row.unitId) ? row.unitId : ""}
                />
                <Select
                  id={`measure-${row.key}-unit`}
                  label={`Miara ${index + 1}`}
                  hideLabel={index > 0}
                  placeholder="Wybierz miarę…"
                  options={unitOptions}
                  value={row.unitId}
                  onValueChange={(value) => updateMeasure(row.key, { unitId: value })}
                  error={fieldError(state, `measures.${index}.unitId`)}
                />
                <TextField
                  id={`measure-${row.key}-grams`}
                  name="measureGrams"
                  label={`Waga miary ${index + 1}`}
                  hideLabel={index > 0}
                  suffix="g"
                  inputMode="decimal"
                  autoComplete="off"
                  value={row.grams}
                  onChange={(e) => updateMeasure(row.key, { grams: e.target.value })}
                  error={fieldError(state, `measures.${index}.grams`)}
                />
                <Button
                  variant="quiet"
                  size="sm"
                  // Wyrównanie z polami, gdy pierwszy wiersz ma widoczne etykiety.
                  className={index === 0 ? "mt-6" : ""}
                  onClick={() => removeMeasure(row)}
                  aria-label={`Usuń miarę ${unitName(row.unitId) ?? index + 1}`}
                >
                  Usuń
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">Brak miar: w przepisach produkt będzie podawany w gramach.</p>
        )}
        {fieldError(state, "measures") ? (
          <p className="text-margin text-sm font-bold">{fieldError(state, "measures")}</p>
        ) : null}
        <div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const key = nextKey.current++;
              setMeasures((rows) => [...rows, { key, unitId: "", grams: "" }]);
            }}
          >
            Dodaj miarę
          </Button>
        </div>
      </fieldset>
    </>
  );
}
