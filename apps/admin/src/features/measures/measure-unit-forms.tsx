"use client";

import type { MeasureUnitDto } from "@sano/core";
import { Button } from "@sano/ui";
import { useActionState, useState } from "react";
import { fieldError, IDLE, type FormState } from "@/features/forms/form-state";
import { TextField } from "@/features/forms/text-field";
import {
  createMeasureUnitAction,
  deleteMeasureUnitAction,
  renameMeasureUnitAction,
} from "./actions";

/** Dodawanie miary. Pole czyści się tylko po udanym zapisie; po błędzie wpisana nazwa zostaje. */
export function AddMeasureUnitForm({ maxLength }: { maxLength: number }) {
  const [name, setName] = useState("");
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await createMeasureUnitAction(prev, formData);
      if (result.status === "saved") setName("");
      return result;
    },
    IDLE,
  );
  return (
    <form action={formAction} noValidate className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <TextField
          id="new-unit-name"
          name="name"
          label="Nowa miara"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldError(state, "name")}
          maxLength={maxLength}
          autoComplete="off"
          placeholder="np. plaster"
          className="w-72"
        />
        <Button type="submit" variant="secondary" size="sm" className="mt-6" disabled={pending}>
          {pending ? "Dodawanie…" : "Dodaj"}
        </Button>
      </div>
      <p role="status" className="text-sm font-bold">
        {state.status === "saved" && !pending ? state.message : ""}
      </p>
    </form>
  );
}

/** Wiersz słownika: zmiana nazwy i usunięcie (tylko gdy żaden produkt nie używa miary). */
export function MeasureUnitRow({ unit, maxLength }: { unit: MeasureUnitDto; maxLength: number }) {
  const [name, setName] = useState(unit.name);
  const [renameState, renameAction, renaming] = useActionState(
    renameMeasureUnitAction.bind(null, unit.id),
    IDLE,
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteMeasureUnitAction.bind(null, unit.id),
    IDLE,
  );
  const error =
    renameState.status === "error"
      ? (fieldError(renameState, "name") ?? renameState.error)
      : deleteState.status === "error"
        ? deleteState.error
        : undefined;
  const changed = name.trim() !== unit.name;

  return (
    <tr className="align-top">
      <td className="py-2 pr-4">
        <form action={renameAction} noValidate className="flex items-start gap-2">
          <TextField
            id={`unit-${unit.id}`}
            name="name"
            label={`Nazwa miary „${unit.name}”`}
            hideLabel
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={error}
            maxLength={maxLength}
            autoComplete="off"
            className="w-72"
          />
          {changed ? (
            <Button type="submit" variant="secondary" size="sm" disabled={renaming}>
              {renaming ? "Zapisywanie…" : "Zapisz nazwę"}
            </Button>
          ) : null}
          <p role="status" className="pt-2 text-sm font-bold">
            {renameState.status === "saved" && !changed && !renaming ? renameState.message : ""}
          </p>
        </form>
      </td>
      <td className="py-2 pt-4 pr-4 text-right tabular-nums">{unit.productCount}</td>
      <td className="py-2 text-right">
        {unit.productCount === 0 ? (
          <form action={deleteAction}>
            <Button
              type="submit"
              variant="quiet"
              size="sm"
              disabled={deleting}
              aria-label={`Usuń miarę „${unit.name}”`}
            >
              Usuń
            </Button>
          </form>
        ) : (
          <span className="text-muted inline-block pt-2 text-sm">używana</span>
        )}
      </td>
    </tr>
  );
}
