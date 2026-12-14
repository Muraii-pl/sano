"use client";

import type {
  ProfileSummaryDto,
  ShoppingDaysChoiceDto,
  ShoppingItemDto,
  ShoppingRecipeDto,
} from "@sano/core";
import {
  formatCount,
  formatDayOfMonth,
  formatDayShort,
  formatIngredientAmount,
  formatServings,
  formatShoppingDays,
  formatWeekdayShort,
} from "@sano/core/format";
import { CheckIcon, IDLE, buttonStyles, fieldError, type FormState } from "@sano/ui";
import { submitWithoutReset } from "@sano/ui/form-hooks";
import { MultiSelect, Select } from "@sano/ui/select";
import { useActionState, useId, useOptimistic, useState, type ReactNode } from "react";
import {
  changeShoppingDaysAction,
  createShoppingListAction,
  setShoppingCheckedAction,
  setShoppingServingsAction,
  shareShoppingListAction,
} from "./actions";
import { OriginField } from "./tab-origin";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

function FormError({ state }: { state: FormState }) {
  return state.status === "error" ? (
    <p role="alert" className="text-margin text-sm font-bold">
      {state.error}
    </p>
  ) : null;
}

/**
 * Pozycja listy jako przełącznik (`aria-pressed`). Stan zmienia się od razu (optymistycznie),
 * bo w sklepie liczy się szybkość; zapis wysyła stan docelowy, a błąd przywraca stan z serwera.
 */
export function ItemToggle({ listId, item }: { listId: string; item: ShoppingItemDto }) {
  const [checked, setChecked] = useOptimistic(item.checked);
  const [state, formAction, pending] = useActionState(async (prev: FormState, data: FormData) => {
    setChecked(data.get("checked") === "true");
    return setShoppingCheckedAction(prev, data);
  }, IDLE);
  const amount = formatIngredientAmount(item.grams, item.measure);
  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)}>
      <input type="hidden" name="listId" value={listId} />
      <OriginField />
      <input type="hidden" name="productId" value={item.productId} />
      <input type="hidden" name="checked" value={String(!checked)} />
      <button
        type="submit"
        aria-pressed={checked}
        aria-busy={pending || undefined}
        className="hover:bg-ink-soft rounded-control flex min-h-11 w-full items-start gap-3 px-1 py-2 text-left"
      >
        <span
          aria-hidden="true"
          className={`rounded-check mt-0.5 flex size-6 shrink-0 items-center justify-center border-2 ${
            checked ? "border-ink bg-ink text-paper" : "border-ink bg-sheet"
          }`}
        >
          {checked ? <CheckIcon /> : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <span className={`font-bold ${checked ? "text-muted line-through" : ""}`}>
            {item.name}
          </span>
          <span className={checked ? "text-muted line-through" : "text-graphite"}>{amount}</span>
        </span>
      </button>
      <FormError state={state} />
    </form>
  );
}

/**
 * Porcje przepisu na liście: −/+ wysyłają wartość docelową, „Przywróć” wraca do liczby posiłków.
 * 0 = nie kupuję (np. resztki w lodówce).
 */
export function ServingsControl({
  listId,
  recipe,
  maxServings,
}: {
  listId: string;
  recipe: ShoppingRecipeDto;
  /** `SHOPPING_LIST_MAX_SERVINGS` z serwera (`@sano/core` nie trafia do klienta). */
  maxServings: number;
}) {
  const [state, formAction, pending] = useActionState(setShoppingServingsAction, IDLE);
  const step = (target: number, label: string, sign: string) => (
    <button
      type="submit"
      name="servings"
      value={target}
      disabled={pending || target < 0 || target > maxServings}
      aria-label={`${recipe.name}: ${label} (${formatServings(target)})`}
      className={buttonStyles({ variant: "secondary", size: "icon" })}
    >
      <span aria-hidden="true">{sign}</span>
    </button>
  );
  const meals = formatCount(recipe.plannedMeals, {
    one: "posiłek",
    few: "posiłki",
    many: "posiłków",
  });
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-1"
    >
      <input type="hidden" name="listId" value={listId} />
      <OriginField />
      <input type="hidden" name="recipeId" value={recipe.id} />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">{recipe.name}</p>
          <p className="text-muted text-sm">
            {recipe.overridden ? `Z planu: ${meals}` : `${meals} w planie`}
            {recipe.servings === 0 ? ". Nie kupuję" : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {step(recipe.servings - 1, "mniej porcji", "−")}
          <output className="font-display min-w-8 text-center text-xl font-bold">
            <span aria-hidden="true">{recipe.servings}</span>
            <span className="sr-only">{formatServings(recipe.servings)}</span>
          </output>
          {step(recipe.servings + 1, "więcej porcji", "+")}
        </div>
      </div>
      {recipe.overridden ? (
        <button
          type="submit"
          name="reset"
          value="true"
          disabled={pending}
          className={buttonStyles({ variant: "quiet", className: "self-start" })}
        >
          Przywróć porcje z planu ({recipe.plannedMeals})
        </button>
      ) : null}
      <FormError state={state} />
    </form>
  );
}

type DaysOption = "WEEK" | "FORTNIGHT" | "CHOSEN";

/**
 * Wybór dni listy: ten tydzień, 14 dni albo pojedyncze dni (z tego i następnego tygodnia).
 * Używany przy nowej liście, „Nowa lista” (zastępuje bieżącą) i „Zmień dni”.
 */
export function DaysForm({
  mode,
  days,
  listId,
  currentDates = [],
}: {
  mode: "create" | "replace" | "change";
  days: ShoppingDaysChoiceDto;
  listId?: string;
  currentDates?: readonly string[];
}) {
  const action: Action = mode === "change" ? changeShoppingDaysAction : createShoppingListAction;
  const [state, formAction, pending] = useActionState(action, IDLE);
  // Lista z dniami innymi niż „ten tydzień” startuje od „Wybrane dni” z jej dniami.
  const [option, setOption] = useState<DaysOption>(() =>
    currentDates.length > 0 && currentDates.join() !== days.week.join() ? "CHOSEN" : "WEEK",
  );
  const [chosen, setChosen] = useState<readonly string[]>(() =>
    currentDates.filter((d) => days.choosable.includes(d)),
  );
  const id = useId();
  const options = [
    { value: "WEEK", label: `Ten tydzień (${formatShoppingDays(days.week)})` },
    { value: "FORTNIGHT", label: `14 dni (${formatShoppingDays(days.fortnight)})` },
    { value: "CHOSEN", label: "Wybrane dni" },
  ];
  const toggle = (date: string) =>
    setChosen((current) =>
      current.includes(date) ? current.filter((d) => d !== date) : [...current, date].sort(),
    );
  const submitLabel =
    mode === "change" ? "Zmień dni" : mode === "replace" ? "Zastąp listę" : "Utwórz listę";
  const datesError = fieldError(state, "dates");
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-4"
    >
      {listId ? <input type="hidden" name="listId" value={listId} /> : null}
      <OriginField />
      <input type="hidden" name="selected" value={days.selected} />
      {mode === "replace" ? <input type="hidden" name="replace" value="true" /> : null}
      <Select
        id={`${id}-option`}
        label="Dni listy"
        name="option"
        size="lg"
        options={options}
        value={option}
        onValueChange={(value) => setOption(value as DaysOption)}
        error={fieldError(state, "option")}
      />
      {option === "CHOSEN" ? (
        <fieldset className="flex flex-col gap-2" aria-describedby={`${id}-dates-hint`}>
          <legend className="font-bold">Dni (ten i następny tydzień)</legend>
          <p id={`${id}-dates-hint`} className="text-muted text-sm">
            {chosen.length > 0 ? `Wybrano: ${formatShoppingDays(chosen)}` : "Zaznacz dni."}
          </p>
          <div className="grid grid-cols-7 gap-1">
            {days.choosable.map((date) => {
              const pressed = chosen.includes(date);
              return (
                <button
                  key={date}
                  type="button"
                  aria-pressed={pressed}
                  aria-label={formatDayShort(date)}
                  onClick={() => toggle(date)}
                  className={buttonStyles({
                    variant: pressed ? "primary" : "secondary",
                    size: "fill",
                    className: "flex-col gap-0 px-0 text-xs",
                  })}
                >
                  <span aria-hidden="true">{formatWeekdayShort(date)}</span>
                  <span aria-hidden="true" className="text-base">
                    {formatDayOfMonth(date)}
                  </span>
                </button>
              );
            })}
          </div>
          {chosen.map((date) => (
            <input key={date} type="hidden" name="dates" value={date} />
          ))}
          {datesError ? (
            <p role="alert" className="text-margin text-sm font-bold">
              {datesError}
            </p>
          ) : null}
        </fieldset>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={buttonStyles({ variant: mode === "replace" ? "danger" : "primary" })}
      >
        {submitLabel}
      </button>
      <FormError state={state} />
    </form>
  );
}

/** Komu udostępnić listę (inne profile). Pełny zbiór: odznaczenie odbiera dostęp. */
export function ShareForm({
  listId,
  profiles,
  sharedWith,
}: {
  listId: string;
  profiles: readonly ProfileSummaryDto[];
  sharedWith: readonly ProfileSummaryDto[];
}) {
  const [state, formAction, pending] = useActionState(shareShoppingListAction, IDLE);
  const id = useId();
  if (profiles.length === 0) {
    return <p className="text-muted text-sm">Nie ma innych profili, którym można ją udostępnić.</p>;
  }
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-3"
    >
      <input type="hidden" name="listId" value={listId} />
      <OriginField />
      <MultiSelect
        id={`${id}-profiles`}
        label="Udostępnij"
        name="profileIds"
        size="lg"
        placeholder="Nikomu"
        options={profiles.map((p) => ({ value: p.id, label: p.name }))}
        defaultValue={sharedWith.map((p) => p.id)}
        hint="Te osoby zobaczą listę w zakładce „Zakupy”, mogą odhaczać i zmieniać porcje."
        error={fieldError(state, "profileIds")}
      />
      <button type="submit" disabled={pending} className={buttonStyles({ variant: "secondary" })}>
        Zapisz udostępnienie
      </button>
      {state.status === "saved" ? (
        <p role="status" className="text-sm">
          Zapisano.
        </p>
      ) : null}
      <FormError state={state} />
    </form>
  );
}

/** Przycisk z jedną akcją listy (np. „Wyczyść zaznaczenia”, „Usuń listę”). */
export function ListActionButton({
  action,
  listId,
  variant = "secondary",
  children,
}: {
  action: Action;
  listId: string;
  variant?: "secondary" | "quiet" | "danger";
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)}>
      <input type="hidden" name="listId" value={listId} />
      <OriginField />
      <button type="submit" disabled={pending} className={buttonStyles({ variant })}>
        {children}
      </button>
      <FormError state={state} />
    </form>
  );
}
