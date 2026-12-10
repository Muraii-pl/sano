"use client";

import type { StepDto } from "@sano/core";
import { formatGramsPrecise, formatStepReference } from "@sano/core/format";
import { withAmount, type ReferenceOption, type StepPreview } from "@sano/core/preview";
import { Button, TextField } from "@sano/ui";
import { Select } from "@sano/ui/select";
import { useState, type KeyboardEvent } from "react";

/** Narzędzia kroków z odwołaniami do składników (podgląd na żywo i „Wstaw składnik”). */
export interface StepTools {
  /** Podgląd kroków tej listy, po indeksie (te same reguły co zapis). */
  preview: readonly StepPreview[];
  /** Składniki i zamienniki całego przepisu, które krok może wskazać. */
  references: readonly ReferenceOption[];
  /** Indeks części listy kroków: 0 = główna, 1… = sekcje. */
  ownPart: number;
}

/**
 * Krok tak, jak pokaże go aplikacja (ilości dla bazowej liczby porcji), i błąd odwołania na żywo.
 * Podgląd tylko dla kroków z odwołaniem: zwykły tekst go nie potrzebuje. Miejsce na błąd jest
 * zawsze w DOM (`aria-live`), żeby czytnik ekranu ogłosił błąd, gdy się pojawi.
 */
export function StepPreviewLine({
  id,
  preview,
  serverError,
}: {
  id: string;
  preview: StepPreview | undefined;
  /** Błąd z ostatniego zapisu: nie powtarzamy go, gdy podgląd mówi to samo. */
  serverError?: string;
}) {
  const hasReference = preview?.segments.some((s) => s.kind === "amount") ?? false;
  const error = preview?.error !== serverError ? preview?.error : undefined;
  return (
    <div id={id} className="text-sm">
      {preview && hasReference ? (
        <p>
          <span className="text-muted">W aplikacji: </span>
          <StepText step={preview.segments} />
        </p>
      ) : null}
      <p aria-live="polite" className="text-margin font-bold empty:hidden">
        {error ?? ""}
      </p>
    </div>
  );
}

/** Czy `StepPreviewLine` coś pokazuje (krok z odwołaniem albo nowy błąd); do `aria-describedby`. */
export function previewVisible(preview: StepPreview | undefined, serverError?: string): boolean {
  if (!preview) return false;
  const hasReference = preview.segments.some((s) => s.kind === "amount");
  return hasReference || (preview.error !== undefined && preview.error !== serverError);
}

function StepText({ step }: { step: StepDto }) {
  return step.map((segment, index) =>
    segment.kind === "text" ? (
      // Indeks jako klucz: segmenty kroku to statyczna lista.
      <span key={index}>{segment.text}</span>
    ) : (
      <strong key={index}>
        {formatStepReference(
          segment.amount.productName,
          segment.amount.grams,
          segment.amount.measure,
        )}
      </strong>
    ),
  );
}

/**
 * Panel „Wstaw składnik”: wybór składnika (albo zamiennika) z dowolnej części przepisu i ilość
 * w gramach (puste = reszta). Znacznik trafia w miejsce kursora w polu kroku (`onInsert`).
 * Enter w polu ilości wstawia (zamiast wysłać formularz przepisu), Escape zamyka panel.
 */
export function StepReferencePicker({
  idPrefix,
  stepLabel,
  tools,
  onInsert,
  onClose,
}: {
  idPrefix: string;
  stepLabel: string;
  tools: StepTools;
  onInsert: (markup: string) => void;
  onClose: () => void;
}) {
  // Wybór po części i produkcie, nie po pozycji: lista zmienia się, gdy admin edytuje składniki.
  const choices = tools.references.flatMap((ref) => {
    const markup = ref.markupByPart[tools.ownPart];
    return markup ? [{ value: `${ref.part}|${ref.productId}`, ref, markup }] : [];
  });
  const hiddenUnnamed = choices.length < tools.references.length;
  const [choice, setChoice] = useState("");
  const [grams, setGrams] = useState("");
  const chosen = choices.find((c) => c.value === choice);
  const markup = chosen ? withAmount(chosen.markup, grams) : null;
  const gramsError =
    grams.trim() !== "" && withAmount("{x}", grams) === null
      ? "Podaj liczbę gramów większą od 0, np. 5 albo 2,5"
      : undefined;

  const insert = () => {
    if (markup) onInsert(markup);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  if (choices.length === 0) {
    return (
      <div className="border-ink-soft rounded-control flex items-center gap-3 border-2 p-3 text-sm">
        <p>
          {hiddenUnnamed
            ? "Nadaj sekcji nazwę, żeby wskazać jej składniki z innych części."
            : "Najpierw dodaj składniki z produktem i gramami."}
        </p>
        <Button variant="quiet" size="sm" onClick={onClose}>
          Zamknij
        </Button>
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label={`${stepLabel}: wstaw składnik`}
      className="border-ink-soft rounded-control flex flex-col gap-3 border-2 p-3"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_10rem] items-start gap-3">
        <Select
          id={`${idPrefix}-ref-product`}
          label="Składnik"
          placeholder="Wybierz składnik…"
          hint={
            hiddenUnnamed
              ? "Składników sekcji bez nazwy nie ma na liście: najpierw nadaj jej nazwę."
              : undefined
          }
          options={choices.map((c) => ({
            value: c.value,
            label: optionLabel(c.ref),
            searchText: `${c.ref.partName} ${c.ref.productName}`,
          }))}
          value={choice}
          onValueChange={setChoice}
          autoFocus
        />
        <TextField
          id={`${idPrefix}-ref-grams`}
          label="Ilość"
          suffix="g"
          inputMode="decimal"
          autoComplete="off"
          hint="Puste = reszta."
          error={gramsError}
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              // Bez tego Enter wysłałby cały formularz przepisu.
              e.preventDefault();
              insert();
            } else onKeyDown(e);
          }}
        />
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={!markup} onClick={insert}>
          Wstaw
        </Button>
        <Button variant="quiet" size="sm" onClick={onClose}>
          Anuluj
        </Button>
      </div>
    </div>
  );
}

/** „Sos jogurtowy: Oliwa z oliwek (zamiennik), zostało 2,5 g z 5 g”. */
function optionLabel(ref: ReferenceOption): string {
  const kind = ref.isSubstitute ? " (zamiennik)" : "";
  return `${ref.partName}: ${ref.productName}${kind}, zostało ${formatGramsPrecise(ref.remaining)} z ${formatGramsPrecise(ref.grams)}`;
}
