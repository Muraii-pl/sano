"use client";

import type { MeasureUnitDto } from "@sano/core";
import { DictionaryEditor, type DictionaryLabels } from "@/features/dictionary/dictionary-editor";
import {
  createMeasureUnitAction,
  deleteMeasureUnitAction,
  renameMeasureUnitAction,
} from "./actions";

const LABELS: DictionaryLabels = {
  newItem: "Nowa miara",
  placeholder: "np. plaster",
  usageColumn: "Produkty",
  caption: (count) =>
    `Miary w słowniku: ${count}. Zmiana nazwy działa od razu we wszystkich produktach i przepisach.`,
  empty: "Słownik jest pusty.",
  inUse: "używana",
  itemName: (name) => `Nazwa miary „${name}”`,
  deleteItem: (name) => `Usuń miarę „${name}”`,
};

const ACTIONS = {
  create: createMeasureUnitAction,
  rename: renameMeasureUnitAction,
  remove: deleteMeasureUnitAction,
};

/** Słownik miar (bez kolejności: lista po nazwie). */
export function MeasureUnitsEditor({
  units,
  maxLength,
}: {
  units: MeasureUnitDto[];
  maxLength: number;
}) {
  return (
    <DictionaryEditor
      items={units.map((u) => ({ id: u.id, name: u.name, usageCount: u.productCount }))}
      maxLength={maxLength}
      labels={LABELS}
      actions={ACTIONS}
      idPrefix="unit"
    />
  );
}
