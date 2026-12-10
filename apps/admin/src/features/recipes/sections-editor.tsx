"use client";

import type { RecipeProductOptionDto } from "@sano/core";
import type { StepsPreview } from "@sano/core/preview";
import { Button, IDLE, TextField, fieldError, stateTime, type FormState } from "@sano/ui";
import { useRowErrors } from "@sano/ui/form-hooks";
import { useState } from "react";
import { IngredientsEditor, toInputRow, type IngredientRow } from "./ingredients-editor";
import { LineListEditor } from "./line-list-editor";

/** Sekcja w edytorze: nazwa wpisana przez admina, wiersze składników i kroki. */
export interface SectionRow {
  key: number;
  name: string;
  ingredients: IngredientRow[];
  /** Kroki zapisane przy otwarciu formularza (start `LineListEditor`). */
  initialSteps: readonly string[];
  /** Bieżące kroki (z `LineListEditor`), do wysłania w JSON. */
  steps: string[];
  /**
   * Nazwa sekcji użyta ostatnio w odwołaniach `{Nazwa / …}` (ostatnia niepusta i jednoznaczna):
   * od niej formularz przepisuje odwołania przy zmianie nazwy.
   */
  markupName: string;
}

interface SectionsEditorProps {
  sections: readonly SectionRow[];
  onSectionsChange: (sections: SectionRow[]) => void;
  newKey: () => number;
  products: readonly RecipeProductOptionDto[];
  maxIngredients: number;
  maxSubstitutes: number;
  maxLines: number;
  lineMaxLength: number;
  substituteKcalTolerancePercent: number;
  state: FormState;
  /** Podgląd odwołań w krokach całego przepisu (sekcje po indeksie). */
  stepsPreview: StepsPreview;
  /** Rewizja tekstów kroków (zmiana nazwy sekcji w odwołaniach): klucz edytorów kroków. */
  stepsRevision: number;
  /** Zmiana nazwy sekcji: formularz przepisuje też odwołania do niej w krokach. */
  onRename: (key: number, name: string) => void;
}

/**
 * Dodatkowe części przepisu (sos, dip, marynata…): nazwa dowolna, własne składniki i kroki.
 * Gramy dla tej samej bazowej liczby porcji co część główna. Bez limitu liczby sekcji
 * (zaufanie do admina). Formularz wysyła sekcje jako JSON w ukrytym polu `sections`.
 */
export function SectionsEditor({
  sections,
  onSectionsChange,
  newKey,
  products,
  maxIngredients,
  maxSubstitutes,
  maxLines,
  lineMaxLength,
  substituteKcalTolerancePercent,
  state,
  stepsPreview,
  stepsRevision,
  onRename,
}: SectionsEditorProps) {
  // Po przesunięciu albo usunięciu sekcji numery w ścieżkach błędów (`sections.1…`) wskazywałyby
  // inną sekcję: do następnego zapisu edytory sekcji dostają stan bez błędów.
  const [staleAt, setStaleAt] = useState<number | null>(null);
  const sectionsState = staleAt === stateTime(state) ? IDLE : state;
  const markLayoutChanged = () => setStaleAt(stateTime(state));
  const { rowError } = useRowErrors(sectionsState);
  // Nowa sekcja dostaje fokus w polu nazwy.
  const [focusKey, setFocusKey] = useState<number | null>(null);

  const change = (key: number, update: Partial<SectionRow>) =>
    onSectionsChange(sections.map((s) => (s.key === key ? { ...s, ...update } : s)));

  const move = (index: number, by: -1 | 1) => {
    markLayoutChanged();
    const next = [...sections];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onSectionsChange(next);
  };

  const listError = fieldError(state, "sections");

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-lg font-bold">Sekcje (np. sos, dip)</legend>
      <p className="text-muted max-w-3xl text-sm">
        Opcjonalne części przepisu z własnymi składnikami i krokami, np. „Sos czosnkowy” albo
        „Marynata”. Gramy podajesz dla tej samej bazowej liczby porcji, a makro sekcji wchodzi do
        makro na porcję. W aplikacji sekcje są po części głównej, w tej kolejności.
      </p>
      {sections.length > 0 ? (
        <ol className="flex flex-col gap-6">
          {sections.map((section, index) => {
            const path = `sections.${index}`;
            const title = section.name.trim() || "bez nazwy";
            const label = `Sekcja ${index + 1}`;
            return (
              <li
                key={section.key}
                className="border-ink-soft rounded-control flex flex-col gap-4 border-2 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold">
                    {label}: {title}
                  </h3>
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
                      disabled={index === sections.length - 1}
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
                        onSectionsChange(sections.filter((s) => s.key !== section.key));
                      }}
                      aria-label={`Usuń: ${label.toLowerCase()} (${title})`}
                    >
                      Usuń sekcję
                    </Button>
                  </div>
                </div>
                <TextField
                  id={`section-${section.key}-name`}
                  label="Nazwa sekcji"
                  hint="Np. Sos czosnkowy, Dip, Marynata."
                  value={section.name}
                  onChange={(e) => onRename(section.key, e.target.value)}
                  error={rowError(`${path}.name`)}
                  autoFocus={section.key === focusKey}
                  autoComplete="off"
                  className="max-w-xl"
                />
                <IngredientsEditor
                  rows={section.ingredients}
                  onRowsChange={(ingredients) => change(section.key, { ingredients })}
                  newKey={newKey}
                  pathPrefix={`${path}.ingredients`}
                  legend={`Składniki: ${title}`}
                  emptyText="Brak składników. Do publikacji sekcja potrzebuje co najmniej jednego."
                  headingLevel={4}
                  products={products}
                  maxIngredients={maxIngredients}
                  maxSubstitutes={maxSubstitutes}
                  substituteKcalTolerancePercent={substituteKcalTolerancePercent}
                  state={sectionsState}
                />
                <LineListEditor
                  key={stepsRevision}
                  idPrefix={`section-${section.key}-step`}
                  onTextsChange={(steps) => change(section.key, { steps })}
                  errorPath={`${path}.steps`}
                  legend={`Kroki: ${title}`}
                  hint="Opcjonalne. Numeracja w aplikacji zaczyna się od 1 w każdej sekcji. Odwołania do składników jak w krokach głównych: bez nazwy części wskazują składnik tej sekcji."
                  itemLabel={(n) => `${title}, krok ${n}`}
                  addLabel="Dodaj krok sekcji"
                  emptyText="Brak kroków sekcji."
                  initial={section.initialSteps}
                  maxRows={maxLines}
                  maxLength={lineMaxLength}
                  state={sectionsState}
                  stepTools={{
                    preview: stepsPreview.sections[index] ?? [],
                    references: stepsPreview.references,
                    ownPart: index + 1,
                  }}
                />
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm">Brak sekcji.</p>
      )}
      {listError ? <p className="text-margin text-sm font-bold">{listError}</p> : null}
      <div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            const key = newKey();
            setFocusKey(key);
            onSectionsChange([
              ...sections,
              { key, name: "", ingredients: [], initialSteps: [], steps: [], markupName: "" },
            ]);
          }}
        >
          Dodaj sekcję
        </Button>
      </div>
    </fieldset>
  );
}

/** Stan sekcji → wejście use case'a (bez kluczy; kroki z edytora). */
export function toSectionInput(section: SectionRow) {
  return {
    name: section.name,
    ingredients: section.ingredients.map(toInputRow),
    steps: section.steps,
  };
}
