"use client";

import type { RecipeGroupDto } from "@sano/core";
import { formatCount } from "@sano/core/format";
import { DictionaryEditor, type DictionaryLabels } from "@/features/dictionary/dictionary-editor";
import {
  createRecipeGroupAction,
  deleteRecipeGroupAction,
  renameRecipeGroupAction,
} from "./actions";

/** Dopełniacz: „od 1 przepisu”, „od 2 przepisów”, „od 5 przepisów”. */
const RECIPES_GENITIVE = { one: "przepisu", few: "przepisów", many: "przepisów" };

const LABELS: DictionaryLabels = {
  newItem: "Nowa grupa",
  placeholder: "np. Kolacje",
  usageColumn: "Przepisy",
  caption: (count) =>
    `Grupy: ${count}. Przepis może mieć kilka grup. Nazwa zmienia się od razu w aplikacji.`,
  empty: "Nie ma jeszcze grup.",
  inUse: "ma przepisy",
  confirmDeleteUsed: (name, count) =>
    `Grupa „${name}” zostanie odpięta od ${formatCount(count, RECIPES_GENITIVE)}. Jeśli dla któregoś to jedyna grupa, usunięcie zostanie zablokowane.`,
  itemName: (name) => `Nazwa grupy „${name}”`,
  deleteItem: (name) => `Usuń grupę „${name}”`,
};

const ACTIONS = {
  create: createRecipeGroupAction,
  rename: renameRecipeGroupAction,
  remove: deleteRecipeGroupAction,
};

/** Słownik grup przepisów (etykiety, po nazwie). */
export function RecipeGroupsEditor({
  groups,
  maxLength,
}: {
  groups: RecipeGroupDto[];
  maxLength: number;
}) {
  return (
    <DictionaryEditor
      items={groups.map((g) => ({ id: g.id, name: g.name, usageCount: g.recipeCount }))}
      maxLength={maxLength}
      labels={LABELS}
      actions={ACTIONS}
      idPrefix="group"
    />
  );
}
