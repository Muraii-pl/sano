"use client";

import { submitWithoutReset } from "@sano/ui/form-hooks";
import type { RecipeFormDto } from "@sano/core";
import { Button, IDLE, TextField, fieldError, type FormState } from "@sano/ui";
import { previewNutritionPerServing } from "@sano/core/preview";
import { MultiSelect } from "@sano/ui/select";
import Link from "next/link";
import { useActionState, useMemo, useRef, useState } from "react";
import { createRecipeAction, updateRecipeAction } from "./actions";
import {
  IngredientsEditor,
  NutritionSummary,
  previewAmount,
  toIngredientRows,
  toInputRow,
  type IngredientRow,
} from "./ingredients-editor";
import { LineListEditor } from "./line-list-editor";
import { SectionsEditor, toSectionInput, type SectionRow } from "./sections-editor";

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

/** Zapisane składniki i sekcje → wiersze edytorów z kluczami 0, 1, 2… */
function toInitialRows(recipe: RecipeFormDto["recipe"]): {
  ingredients: IngredientRow[];
  sections: SectionRow[];
  nextKey: number;
} {
  let key = 0;
  const newKey = () => key++;
  const ingredients = toIngredientRows(recipe?.ingredients ?? [], newKey);
  const sections = (recipe?.sections ?? []).map((section) => ({
    key: newKey(),
    name: section.name,
    ingredients: toIngredientRows(section.ingredients, newKey),
    initialSteps: section.steps,
    steps: [...section.steps],
  }));
  return { ingredients, sections, nextKey: key };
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

  // Wiersze startowe dostają klucze 0, 1, 2… z lokalnego licznika, a dalsze (w zdarzeniach)
  // ze wspólnego licznika formularza: klucze są w id pól, więc unikalne na stronie.
  const [initialRows] = useState(() => toInitialRows(recipe));
  const keyCounter = useRef(initialRows.nextKey);
  const newKey = () => keyCounter.current++;
  const [ingredients, setIngredients] = useState(initialRows.ingredients);
  const [sections, setSections] = useState(initialRows.sections);
  // Makro na porcję ze wszystkich części (sos też się je), liczone przez domenę.
  const nutrition = previewNutritionPerServing(
    [...ingredients, ...sections.flatMap((s) => s.ingredients)].map((row) =>
      previewAmount(form.products, row),
    ),
    times.baseServings,
  );

  const groupsError = fieldError(state, "groupIds");
  const groupOptions = useMemo(
    () => form.groups.map((group) => ({ value: group.id, label: group.name })),
    [form.groups],
  );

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

      {/* Sekcja jak „Czas i porcje”: nagłówek `legend` `text-lg`, pole z ukrytą etykietą. */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-bold">Grupy</legend>
        {form.groups.length > 0 ? (
          // Grupy wysyłane jak dawniej checkboxy: pole `groupId` na każdą wybraną (`getAll`).
          // `required` pokazuje komunikat przed wysyłką; regułę i tak sprawdza use case.
          <MultiSelect
            id="recipe-groups"
            name="groupId"
            label="Grupy"
            hideLabel
            hint="Co najmniej jedna. W aplikacji „Zmień przepis” podpowiada przepisy z grupy posiłku."
            placeholder="Wybierz grupy…"
            options={groupOptions}
            value={groupIds}
            onValueChange={setGroupIds}
            required
            requiredMessage="Wybierz co najmniej jedną grupę"
            error={groupsError}
            className="max-w-xl"
          />
        ) : (
          <>
            <p className="text-sm">
              Nie ma jeszcze grup. Dodaj je w{" "}
              <Link href="/grupy" className="text-ink font-bold underline underline-offset-4">
                słowniku grup
              </Link>
              .
            </p>
            {/* Bez pola nie ma czego opisać przez `aria-describedby`: błąd ogłaszany od razu. */}
            {groupsError ? (
              <p id="recipe-groups-error" role="alert" className="text-margin text-sm font-bold">
                {groupsError}
              </p>
            ) : null}
          </>
        )}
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
        Zapis zastępuje składniki i sekcje w całości, więc formularz zawsze wysyła pełne listy
        (inaczej zapis innych pól skasowałby składniki albo sos).
      */}
      <input type="hidden" name="ingredients" value={JSON.stringify(ingredients.map(toInputRow))} />
      <input type="hidden" name="sections" value={JSON.stringify(sections.map(toSectionInput))} />
      <NutritionSummary
        preview={nutrition}
        empty={ingredients.length === 0 && sections.every((s) => s.ingredients.length === 0)}
      />
      <IngredientsEditor
        rows={ingredients}
        onRowsChange={setIngredients}
        newKey={newKey}
        pathPrefix="ingredients"
        legend="Składniki"
        hint={
          <p className="text-muted max-w-3xl text-sm">
            Gramy dla bazowej liczby porcji, z przecinkiem, np. 2,5. Miara domowa jest tylko opisem
            (np. „sztuka”), gramy zostają źródłem prawdy. Zamienniki są tylko do podglądu w
            aplikacji i nie wchodzą do makro. Brakuje produktu? Dodaj go i opublikuj w{" "}
            <Link href="/produkty" className="text-ink font-bold underline underline-offset-4">
              produktach
            </Link>
            .
          </p>
        }
        emptyText="Brak składników. Do publikacji potrzebny co najmniej jeden."
        products={form.products}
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
      <SectionsEditor
        sections={sections}
        onSectionsChange={setSections}
        newKey={newKey}
        products={form.products}
        maxIngredients={limits.maxIngredients}
        maxSubstitutes={limits.maxSubstitutes}
        maxLines={limits.maxLines}
        lineMaxLength={limits.lineMaxLength}
        substituteKcalTolerancePercent={form.substituteKcalTolerancePercent}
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
