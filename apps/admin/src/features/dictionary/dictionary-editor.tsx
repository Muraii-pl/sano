"use client";

import { Button, buttonStyles, TrashIcon } from "@sano/ui";
import { useActionState, useRef, useState } from "react";
import { fieldError, IDLE, stateTime, type FormState } from "@/features/forms/form-state";
import { TextField } from "@/features/forms/text-field";

/**
 * Wspólny edytor słownika (miary, grupy przepisów): dodawanie, tabela z nazwą do edycji,
 * licznikiem użyć i koszem (przy używanych tylko z `confirmDeleteUsed`).
 * Reguły (unikalna nazwa, kiedy wolno usunąć) są w use case'ach.
 * Etykiety to funkcje, więc konfigurację tworzy komponent kliencki danego słownika.
 */

export interface DictionaryItem {
  id: string;
  name: string;
  /** Ile razy pozycja jest użyta (np. produkty z miarą, przepisy w grupie). */
  usageCount: number;
}

export interface DictionaryLabels {
  /** Etykieta pola dodawania, np. „Nowa miara”. */
  newItem: string;
  placeholder: string;
  /** Nagłówek kolumny licznika, np. „Produkty”. */
  usageColumn: string;
  /** Podpis tabeli z liczbą pozycji. */
  caption: (count: number) => string;
  empty: string;
  /** Zamiast kosza przy używanej pozycji, np. „używana” (gdy brak `confirmDeleteUsed`). */
  inUse: string;
  /**
   * Jeśli podane, używaną pozycję też można usunąć: kosz rozwija ten opis skutków
   * i przycisk „Tak, usuń” (np. grupa odpinana od przepisów). Brak = używanej nie da się usunąć.
   */
  confirmDeleteUsed?: (name: string, usageCount: number) => string;
  /** Etykieta pola nazwy w wierszu (dla czytników), np. „Nazwa miary „łyżka””. */
  itemName: (name: string) => string;
  deleteItem: (name: string) => string;
}

export interface DictionaryActions {
  create: (prev: FormState, formData: FormData) => Promise<FormState>;
  rename: (id: string, prev: FormState, formData: FormData) => Promise<FormState>;
  remove: (id: string) => Promise<FormState>;
}

interface DictionaryEditorProps {
  items: DictionaryItem[];
  maxLength: number;
  labels: DictionaryLabels;
  actions: DictionaryActions;
  /** Prefiks id pól (unikalne id na stronie). */
  idPrefix: string;
}

export function DictionaryEditor({
  items,
  maxLength,
  labels,
  actions,
  idPrefix,
}: DictionaryEditorProps) {
  return (
    <>
      <AddItemForm
        maxLength={maxLength}
        labels={labels}
        create={actions.create}
        idPrefix={idPrefix}
      />
      {items.length === 0 ? (
        <p className="text-muted">{labels.empty}</p>
      ) : (
        <table className="w-full max-w-2xl border-collapse text-left text-sm">
          <caption className="text-muted mb-2 text-left">{labels.caption(items.length)}</caption>
          <thead className="border-graphite text-muted border-b-2">
            <tr>
              <th scope="col" className="py-2 pr-4 font-bold">
                Nazwa
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-bold">
                {labels.usageColumn}
              </th>
              <th scope="col" className="py-2 text-right font-bold">
                <span className="sr-only">Akcje</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {items.map((item) => (
              // Klucz bez nazwy: po zmianie nazwy wiersz zostaje (z komunikatem „Zapisano nazwę.”),
              // a pole już pokazuje zapisaną nazwę, więc przycisk znika.
              <ItemRow
                key={item.id}
                item={item}
                maxLength={maxLength}
                labels={labels}
                actions={actions}
                idPrefix={idPrefix}
              />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

/** Dodawanie. Pole czyści się tylko po udanym zapisie; po błędzie wpisana nazwa zostaje. */
function AddItemForm({
  maxLength,
  labels,
  create,
  idPrefix,
}: {
  maxLength: number;
  labels: DictionaryLabels;
  create: DictionaryActions["create"];
  idPrefix: string;
}) {
  const [name, setName] = useState("");
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await create(prev, formData);
      if (result.status === "saved") setName("");
      return result;
    },
    IDLE,
  );
  return (
    <form action={formAction} noValidate className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <TextField
          id={`${idPrefix}-new-name`}
          name="name"
          label={labels.newItem}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldError(state, "name")}
          maxLength={maxLength}
          autoComplete="off"
          placeholder={labels.placeholder}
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

/**
 * Wiersz: zmiana nazwy i usunięcie (używanej pozycji tylko z `confirmDeleteUsed`).
 * Błąd pokazujemy tylko z ostatniej operacji: zmiany nazwy pod polem, usunięcia przy koszu.
 */
function ItemRow({
  item,
  maxLength,
  labels,
  actions,
  idPrefix,
}: {
  item: DictionaryItem;
  maxLength: number;
  labels: DictionaryLabels;
  actions: DictionaryActions;
  idPrefix: string;
}) {
  const [name, setName] = useState(item.name);
  const [renameState, renameAction, renaming] = useActionState(
    actions.rename.bind(null, item.id),
    IDLE,
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    actions.remove.bind(null, item.id),
    IDLE,
  );
  const renameIsLast = stateTime(renameState) >= stateTime(deleteState);
  const renameError =
    renameIsLast && renameState.status === "error"
      ? (fieldError(renameState, "name") ?? renameState.error)
      : undefined;
  const deleteError =
    !renameIsLast && deleteState.status === "error" ? deleteState.error : undefined;
  const changed = name.trim() !== item.name;
  const confirmRef = useRef<HTMLDetailsElement>(null);
  // role="alert": fokus zostaje na przycisku usuwania, więc czytnik musi usłyszeć, że nic nie usunięto.
  const deleteErrorText = deleteError ? (
    <p role="alert" className="text-margin text-sm font-bold">
      {deleteError}
    </p>
  ) : null;

  return (
    <tr className="align-top">
      <td className="py-2 pr-4">
        <form action={renameAction} noValidate className="flex items-start gap-2">
          <TextField
            id={`${idPrefix}-${item.id}`}
            name="name"
            label={labels.itemName(item.name)}
            hideLabel
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={renameError}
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
      <td className="py-2 pt-4 pr-4 text-right tabular-nums">{item.usageCount}</td>
      <td className="py-2 text-right">
        {/* Stała szerokość: kosz i napis o użyciu zajmują tyle samo miejsca. */}
        <div className="ml-auto w-28 text-right">
          {item.usageCount > 0 && labels.confirmDeleteUsed ? (
            <details ref={confirmRef} className="relative inline-block text-left">
              <summary
                className={buttonStyles({
                  variant: "quiet",
                  size: "sm",
                  className: "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
                })}
                aria-label={labels.deleteItem(item.name)}
                title={labels.deleteItem(item.name)}
              >
                <TrashIcon className="text-base" />
              </summary>
              <div className="border-line bg-sheet rounded-control absolute right-0 z-10 mt-1 flex w-72 flex-col gap-3 border p-3 text-sm">
                <p>{labels.confirmDeleteUsed(item.name, item.usageCount)}</p>
                {deleteErrorText}
                <div className="flex gap-2">
                  <form action={deleteAction}>
                    <Button type="submit" variant="danger" size="sm" disabled={deleting}>
                      {deleting ? "Usuwanie…" : "Tak, usuń"}
                    </Button>
                  </form>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => {
                      if (confirmRef.current) confirmRef.current.open = false;
                    }}
                  >
                    Anuluj
                  </Button>
                </div>
              </div>
            </details>
          ) : item.usageCount === 0 ? (
            <form action={deleteAction}>
              <Button
                type="submit"
                variant="quiet"
                size="sm"
                disabled={deleting}
                aria-label={labels.deleteItem(item.name)}
                title={labels.deleteItem(item.name)}
              >
                <TrashIcon className="text-base" />
              </Button>
              {deleteErrorText}
            </form>
          ) : (
            <span className="text-muted inline-block pt-2 text-sm">{labels.inUse}</span>
          )}
        </div>
      </td>
    </tr>
  );
}
