"use client";

import type { RecipeFormDto } from "@sano/core";
import { Button } from "@sano/ui";
import Link from "next/link";
import { useActionState, useState } from "react";
import { fieldError, IDLE, type FormState } from "@/features/forms/form-state";
import { submitWithoutReset } from "@/features/forms/submit-without-reset";
import { TextField } from "@/features/forms/text-field";
import { createRecipeAction, updateRecipeAction } from "./actions";
import { IngredientsEditor } from "./ingredients-editor";
import { LineListEditor } from "./line-list-editor";

export interface RecipeFormLimits {
  nameMaxLength: number;
  maxMinutes: number;
  maxServings: number;
  lineMaxLength: number;
  maxIngredients: number;
  maxSubstitutes: number;
  maxLines: number;
}

interface RecipeFormProps {
  /** Opcje (grupy, produkty) i zapisany przepis (`null` = nowy szkic). */
  form: RecipeFormDto;
  limits: RecipeFormLimits;
  /** Po utworzeniu (`?dodano=1`): potwierdzenie do pierwszego zapisu. */
  justCreated?: boolean;
}

/**
 * Formularz przepisu (tworzenie, edycja szkicu i opublikowanego). Walidacja i reguły są w
 * use case'ach: formularz pokazuje błędy z serwera przy polach (`noValidate`, komunikaty po polsku).
 */
export function RecipeForm({ form, limits, justCreated = false }: RecipeFormProps) {
  const recipe = form.recipe;
  const action = recipe ? updateRecipeAction.bind(null, recipe.id) : createRecipeAction;
  const [state, formAction, pending] = useActionState(action, IDLE);

  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      noValidate
      className="flex flex-col gap-8"
    >
      {justCreated && state.status === "idle" ? (
        <p role="status" className="border-ink border-l-4 py-1 pl-3 font-bold">
          Dodano przepis jako szkic. W aplikacji pojawi się dopiero po publikacji.
        </p>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      {/*
        Klucz = wersja przepisu: po udanym zapisie albo zmianie statusu (refresh) pola startują od
        stanu z bazy. Po błędzie wersja się nie zmienia, więc wpisane wartości zostają.
      */}
      <RecipeFields
        key={recipe ? recipe.version : "new"}
        form={form}
        state={state}
        limits={limits}
      />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Zapisywanie…" : recipe ? "Zapisz zmiany" : "Dodaj jako szkic"}
        </Button>
        <p role="status" className="text-sm font-bold">
          {state.status === "saved" && !pending ? state.message : ""}
        </p>
      </div>
    </form>
  );
}

/** Liczba do pola tekstowego (puste dla nowego przepisu). */
function toInput(value: number | undefined): string {
  return value === undefined ? "" : String(value);
}

function RecipeFields({
  form,
  state,
  limits,
}: {
  form: RecipeFormDto;
  state: FormState;
  limits: RecipeFormLimits;
}) {
  const recipe = form.recipe;
  // Pola kontrolowane: React 19 resetuje niekontrolowane pola formularza po akcji,
  // a po błędzie walidacji wpisane wartości muszą zostać.
  const [name, setName] = useState(recipe?.name ?? "");
  const [groupIds, setGroupIds] = useState<string[]>(recipe?.groupIds ?? []);
  const [times, setTimes] = useState({
    prepTimeMinutes: toInput(recipe?.prepTimeMinutes),
    totalTimeMinutes: toInput(recipe?.totalTimeMinutes),
    baseServings: toInput(recipe?.baseServings ?? 1),
  });

  const toggleGroup = (id: string, checked: boolean) =>
    setGroupIds((ids) => (checked ? [...ids, id] : ids.filter((g) => g !== id)));

  const groupsError = fieldError(state, "groupIds");

  return (
    <>
      {recipe ? <input type="hidden" name="version" value={recipe.version} /> : null}
      <TextField
        id="recipe-name"
        name="name"
        label="Nazwa"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldError(state, "name")}
        maxLength={limits.nameMaxLength}
        autoComplete="off"
        className="max-w-xl"
      />

      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={groupsError ? "recipe-groups-error" : undefined}
      >
        <legend className="mb-2 text-lg font-bold">Grupy</legend>
        {form.groups.length > 0 ? (
          <>
            <p className="text-muted text-sm">
              Co najmniej jedna. W aplikacji „Zmień przepis” podpowiada przepisy z grupy posiłku.
            </p>
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {form.groups.map((group) => (
                <li key={group.id}>
                  <label className="flex min-h-9 items-center gap-2">
                    <input
                      type="checkbox"
                      name="groupId"
                      value={group.id}
                      checked={groupIds.includes(group.id)}
                      onChange={(e) => toggleGroup(group.id, e.target.checked)}
                      className="accent-ink size-4"
                    />
                    {group.name}
                  </label>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm">
            Nie ma jeszcze grup. Dodaj je w{" "}
            <Link href="/grupy" className="text-ink font-bold underline underline-offset-4">
              słowniku grup
            </Link>
            .
          </p>
        )}
        {groupsError ? (
          <p id="recipe-groups-error" className="text-margin text-sm font-bold">
            {groupsError}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-bold">Czas i porcje</legend>
        <p className="text-muted text-sm">
          Czas łączny obejmuje przygotowanie i np. pieczenie. Gramatury składników podajesz dla
          bazowej liczby porcji.
        </p>
        <div className="grid max-w-2xl grid-cols-3 gap-4">
          <TextField
            id="recipe-prep"
            name="prepTimeMinutes"
            label="Przygotowanie"
            suffix="min"
            inputMode="numeric"
            autoComplete="off"
            maxLength={String(limits.maxMinutes).length}
            value={times.prepTimeMinutes}
            onChange={(e) => setTimes((t) => ({ ...t, prepTimeMinutes: e.target.value }))}
            error={fieldError(state, "prepTimeMinutes")}
          />
          <TextField
            id="recipe-total"
            name="totalTimeMinutes"
            label="Czas łączny"
            suffix="min"
            inputMode="numeric"
            autoComplete="off"
            maxLength={String(limits.maxMinutes).length}
            value={times.totalTimeMinutes}
            onChange={(e) => setTimes((t) => ({ ...t, totalTimeMinutes: e.target.value }))}
            error={fieldError(state, "totalTimeMinutes")}
          />
          <TextField
            id="recipe-servings"
            name="baseServings"
            label="Bazowa liczba porcji"
            hint={`Od 1 do ${limits.maxServings}.`}
            inputMode="numeric"
            autoComplete="off"
            maxLength={String(limits.maxServings).length}
            value={times.baseServings}
            onChange={(e) => setTimes((t) => ({ ...t, baseServings: e.target.value }))}
            error={fieldError(state, "baseServings")}
          />
        </div>
      </fieldset>

      {/*
        Zapis zastępuje składniki w całości, więc edytor zawsze wysyła pełną listę
        (inaczej zapis innych pól skasowałby składniki).
      */}
      <IngredientsEditor
        products={form.products}
        initial={recipe?.ingredients ?? []}
        baseServings={times.baseServings}
        substituteKcalTolerancePercent={form.substituteKcalTolerancePercent}
        maxIngredients={limits.maxIngredients}
        maxSubstitutes={limits.maxSubstitutes}
        state={state}
      />

      <LineListEditor
        name="step"
        errorPath="steps"
        legend="Kroki"
        hint="Każdy krok w osobnym wierszu, zwykły tekst. Do publikacji potrzebny co najmniej jeden."
        itemLabel={(n) => `Krok ${n}`}
        addLabel="Dodaj krok"
        emptyText="Brak kroków."
        initial={recipe?.steps ?? []}
        maxRows={limits.maxLines}
        maxLength={limits.lineMaxLength}
        state={state}
      />
      <LineListEditor
        name="tip"
        errorPath="tips"
        legend="Wskazówki"
        hint="Opcjonalne, np. jak przechowywać albo czym zastąpić."
        itemLabel={(n) => `Wskazówka ${n}`}
        addLabel="Dodaj wskazówkę"
        emptyText="Brak wskazówek."
        initial={recipe?.tips ?? []}
        maxRows={limits.maxLines}
        maxLength={limits.lineMaxLength}
        state={state}
      />
    </>
  );
}
