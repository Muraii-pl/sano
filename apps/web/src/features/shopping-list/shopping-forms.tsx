"use client";

import type {
  ProfileSummaryDto,
  ShoppingDaysChoiceDto,
  ShoppingItemDto,
  ShoppingRecipeDto,
} from "@sano/core";
import {
  formatDayOfMonth,
  formatDayShort,
  formatShoppingDays,
  formatWeekdayShort,
} from "@sano/core/format";
import { IDLE, buttonStyles, fieldError, type FormState } from "@sano/ui";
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
import { ItemCheckButton, ServingsFields } from "./shopping-items";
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
  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)}>
      <input type="hidden" name="listId" value={listId} />
      <OriginField />
      <input type="hidden" name="productId" value={item.productId} />
      <input type="hidden" name="checked" value={String(!checked)} />
      <ItemCheckButton item={item} checked={checked} busy={pending} />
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
  maxServings: number;
}) {
  const [state, formAction, pending] = useActionState(setShoppingServingsAction, IDLE);
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-1"
    >
      <input type="hidden" name="listId" value={listId} />
      <OriginField />
      <input type="hidden" name="recipeId" value={recipe.id} />
      <ServingsFields recipe={recipe} maxServings={maxServings} disabled={pending} />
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
