"use client";

import { submitWithoutReset } from "@sano/ui/form-hooks";
import type { RecipeFormDto } from "@sano/core";
import { Button, IDLE, TextField, fieldError, type FormState } from "@sano/ui";
import {
  MAIN_PART_NAME,
  previewNutritionPerServing,
  previewSteps,
  renamePartInMarkup,
} from "@sano/core/preview";
import { MultiSelect } from "@sano/ui/select";
import { useActionState, useMemo, useRef, useState } from "react";
import { DictionaryLink, useDictionaryOnReturn } from "@/features/forms/dictionary-link";
import { createRecipeAction, loadRecipeOptionsAction, updateRecipeAction } from "./actions";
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
export function RecipeForm({ form: pageForm, limits, justCreated = false }: RecipeFormProps) {
  const recipe = pageForm.recipe;
  const action = recipe ? updateRecipeAction.bind(null, recipe.id) : createRecipeAction;
  const [state, formAction, pending] = useActionState(action, IDLE);
  // Grupy i produkty odświeżane po powrocie z karty słownika (np. po dodaniu tam produktu);
  // przepis, jego wersja i klucz pól zostają z danych strony.
  const pageOptions = useMemo(
    () => ({ groups: pageForm.groups, products: pageForm.products }),
    [pageForm.groups, pageForm.products],
  );
  const options = useDictionaryOnReturn(
    pageOptions,
    () => loadRecipeOptionsAction(recipe?.id),
    keepMissingProducts,
  );
  const form = useMemo(() => ({ ...pageForm, ...options }), [pageForm, options]);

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
/**
 * Produkt, który wypadł z odświeżonej listy (np. zarchiwizowany w innej karcie), zostaje jako
 * niewybieralny: wiersz, w którym już jest wybrany, dalej pokazuje go z miarą i makro (jak
 * archiwalny produkt zapisanego przepisu), a zapis zgłosi go przy polu. Usunięta grupa po prostu
 * znika z wyboru.
 */
function keepMissingProducts(
  previous: Pick<RecipeFormDto, "groups" | "products">,
  next: Pick<RecipeFormDto, "groups" | "products">,
): Pick<RecipeFormDto, "groups" | "products"> {
  const ids = new Set(next.products.map((p) => p.id));
  const missing = previous.products
    .filter((p) => !ids.has(p.id))
    .map((p) => ({ ...p, selectable: false }));
  return {
    groups: next.groups,
    products: [...next.products, ...missing].sort((a, b) => a.name.localeCompare(b.name, "pl")),
  };
}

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
    markupName: section.name,
  }));
  return { ingredients, sections, nextKey: key };
}

/** Podpowiedź pod nagłówkiem kroków: składnia odwołań do składników. */
const STEPS_HINT =
  "Każdy krok w osobnym wierszu. Do publikacji potrzebny co najmniej jeden. Odwołanie do składnika " +
  "z ilością: {Oliwa z oliwek: 5 g}; bez ilości to reszta, której nie opisały inne kroki. Składnik " +
  "z innej części: {Sos jogurtowy / Oliwa z oliwek}, z części głównej: {Główna / …}. " +
  "Klamry { } zawsze oznaczają odwołanie. Najprościej przyciskiem „Wstaw składnik”.";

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
  // Kroki części głównej (pole `step` wysyła je formularz; tu kopia do podglądu odwołań).
  const [steps, setSteps] = useState<string[]>(() => [...(recipe?.steps ?? [])]);
  // Rewizja tekstów kroków zmienianych spoza edytora (zmiana nazwy sekcji w odwołaniach): klucz
  // edytorów kroków, które wtedy startują od nowa z przepisanym tekstem.
  const [stepsRevision, setStepsRevision] = useState(0);
  // Odwołania do składników w krokach na żywo: te same zamiany i reguły co zapis. Bez liczenia
  // przy zmianie pól, które na kroki nie wpływają (nazwa, czasy, grupy).
  const stepsPreview = useMemo(
    () =>
      previewSteps(
        {
          ingredients: ingredients.map(toInputRow),
          steps,
          sections: sections.map(toSectionInput),
        },
        form.products,
      ),
    [ingredients, steps, sections, form.products],
  );

  /**
   * Nowa nazwa sekcji: odwołania `{Stara / …}` w krokach wszystkich części dostają nową nazwę.
   * Pomijamy nazwę pustą, zajętą przez inną sekcję i „Główna” (odwołania zostają przy ostatniej
   * jednoznacznej nazwie, więc pisanie nazwy litera po literze niczego nie gubi).
   */
  const renameSection = (key: number, name: string) => {
    const section = sections.find((s) => s.key === key);
    if (!section) return;
    const next = name.trim();
    const lower = (text: string) => text.trim().toLocaleLowerCase("pl");
    const taken =
      lower(next) === lower(MAIN_PART_NAME) ||
      sections.some((s) => s.key !== key && lower(s.name) === lower(next));
    const old = section.markupName;
    if (next === "" || taken || lower(old) === lower(next)) {
      setSections(sections.map((s) => (s.key === key ? { ...s, name } : s)));
      return;
    }
    const rewrite = (texts: readonly string[]) =>
      old === "" ? [...texts] : texts.map((t) => renamePartInMarkup(t, old, next));
    const nextSteps = rewrite(steps);
    const nextSections = sections.map((s) => {
      const sectionSteps = rewrite(s.steps);
      return {
        ...s,
        ...(s.key === key ? { name, markupName: next } : {}),
        steps: sectionSteps,
        initialSteps: sectionSteps,
      };
    });
    const changed =
      nextSteps.some((t, i) => t !== steps[i]) ||
      nextSections.some((s, i) => s.steps.some((t, j) => t !== sections[i]?.steps[j]));
    setSections(nextSections);
    if (changed) {
      setSteps(nextSteps);
      setStepsRevision((r) => r + 1);
    }
  };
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
              <DictionaryLink href="/grupy">słowniku grup</DictionaryLink>.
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
            <DictionaryLink href="/produkty">produktach</DictionaryLink>.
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
        key={`steps-${stepsRevision}`}
        name="step"
        onTextsChange={setSteps}
        errorPath="steps"
        legend="Kroki"
        hint={STEPS_HINT}
        itemLabel={(n) => `Krok ${n}`}
        addLabel="Dodaj krok"
        emptyText="Brak kroków."
        initial={steps}
        maxRows={limits.maxLines}
        maxLength={limits.lineMaxLength}
        state={state}
        stepTools={{
          preview: stepsPreview.steps,
          references: stepsPreview.references,
          ownPart: 0,
        }}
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
        stepsPreview={stepsPreview}
        stepsRevision={stepsRevision}
        onRename={renameSection}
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
