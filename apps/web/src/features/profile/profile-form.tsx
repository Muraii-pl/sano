"use client";

import type { MealTimeValues, ProfileDto } from "@sano/core";
import { formatClockInput } from "@sano/core/format";
import { Button, IDLE, TextField, fieldError, type FormState } from "@sano/ui";
import { Select } from "@sano/ui/select";
import { submitWithoutReset, useRowErrors } from "@sano/ui/form-hooks";
import { useActionState, useRef, useState } from "react";
import { createProfileAction, updateProfileAction } from "./actions";

export interface ProfileFormLimits {
  nameMaxLength: number;
  mealNameMaxLength: number;
  minKcal: number;
  maxKcal: number;
  maxMeals: number;
}

interface ProfileFormProps {
  /** Brak = nowy profil. */
  profile?: ProfileDto;
  groups: readonly { id: string; name: string }[];
  limits: ProfileFormLimits;
}

/**
 * Profil: nazwa, dzienny cel kcal i szablon posiłków (nazwa, pora, grupa przepisów), z którego
 * powstaje każdy nowy dzień. Walidacja w use case'ach, błędy z serwera przy polach (`noValidate`).
 */
export function ProfileForm({ profile, groups, limits }: ProfileFormProps) {
  const action = profile ? updateProfileAction.bind(null, profile.id) : createProfileAction;
  const [state, formAction, pending] = useActionState(action, IDLE);
  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      noValidate
      className="flex flex-col gap-6"
    >
      {state.status === "error" ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      {/* Klucz = wersja: po zapisie (refresh) pola startują od stanu z bazy, po błędzie zostają. */}
      <ProfileFields
        key={profile?.version ?? "new"}
        profile={profile}
        groups={groups}
        limits={limits}
        state={state}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Zapisywanie…" : profile ? "Zapisz profil" : "Utwórz profil"}
        </Button>
        <p role="status" className="text-sm font-bold">
          {state.status === "saved" && !pending ? state.message : ""}
        </p>
      </div>
    </form>
  );
}

type TimeKind = MealTimeValues["kind"];

interface MealRow {
  key: number;
  name: string;
  timeKind: TimeKind;
  /** Wartość pola `type="time"` (GG:MM) albo pusta. */
  timeFrom: string;
  timeTo: string;
  groupId: string;
}

const TIME_KIND_OPTIONS: readonly { value: TimeKind; label: string }[] = [
  { value: "RANGE", label: "Przedział godzin" },
  { value: "AT", label: "O godzinie" },
  { value: "ANY", label: "Dowolna pora dnia" },
];

/** Szablon nowego profilu: typowy dzień do poprawienia (grupy trzeba wybrać). */
const DEFAULT_MEALS: readonly Omit<MealRow, "key">[] = [
  { name: "Śniadanie", timeKind: "RANGE", timeFrom: "07:00", timeTo: "09:00", groupId: "" },
  { name: "Obiad", timeKind: "RANGE", timeFrom: "13:00", timeTo: "15:00", groupId: "" },
  { name: "Kolacja", timeKind: "ANY", timeFrom: "", timeTo: "", groupId: "" },
];

function toRows(profile?: ProfileDto): MealRow[] {
  const meals = profile
    ? profile.meals.map((meal) => ({
        name: meal.name,
        timeKind: meal.time.kind,
        timeFrom: meal.time.from === undefined ? "" : formatClockInput(meal.time.from),
        timeTo: meal.time.to === undefined ? "" : formatClockInput(meal.time.to),
        groupId: meal.groupId,
      }))
    : DEFAULT_MEALS;
  return meals.map((meal, key) => ({ ...meal, key }));
}

/** Wiersz formularza → wejście use case'a (bez klucza React). */
function toInputMeal(row: MealRow) {
  return {
    name: row.name,
    timeKind: row.timeKind,
    timeFrom: row.timeFrom,
    timeTo: row.timeTo,
    groupId: row.groupId,
  };
}

function ProfileFields({
  profile,
  groups,
  limits,
  state,
}: {
  profile?: ProfileDto;
  groups: readonly { id: string; name: string }[];
  limits: ProfileFormLimits;
  state: FormState;
}) {
  // Pola kontrolowane: po błędzie walidacji wpisane wartości muszą zostać.
  const [name, setName] = useState(profile?.name ?? "");
  const [goal, setGoal] = useState(profile ? String(profile.dailyKcalGoal) : "2000");
  const [meals, setMeals] = useState<MealRow[]>(() => toRows(profile));
  // Klucze nowych wierszy (stabilne przy usuwaniu i przesuwaniu); używany tylko w zdarzeniach.
  const nextKey = useRef(meals.length);
  const { rowError, markLayoutChanged } = useRowErrors(state);
  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }));

  const update = (key: number, change: Partial<MealRow>) =>
    setMeals((rows) => rows.map((row) => (row.key === key ? { ...row, ...change } : row)));
  const move = (index: number, by: -1 | 1) => {
    markLayoutChanged();
    setMeals((rows) => {
      const next = [...rows];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  };

  return (
    <>
      {profile ? <input type="hidden" name="version" value={profile.version} /> : null}
      <input type="hidden" name="meals" value={JSON.stringify(meals.map(toInputMeal))} />
      <TextField
        id="profile-name"
        name="name"
        label="Nazwa profilu"
        hint="Np. imię domownika."
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={limits.nameMaxLength}
        autoComplete="off"
        error={fieldError(state, "name")}
      />
      <TextField
        id="profile-goal"
        name="dailyKcalGoal"
        label="Dzienny cel kcal"
        hint={`Od ${limits.minKcal} do ${limits.maxKcal}.`}
        suffix="kcal"
        inputMode="numeric"
        autoComplete="off"
        inputClassName="w-28"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
        error={fieldError(state, "dailyKcalGoal")}
      />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-bold">Posiłki w ciągu dnia</legend>
        <p className="text-muted text-sm">
          Z tego szablonu powstaje każdy nowy dzień. Zmiana nie rusza dni już zaplanowanych. Grupa
          to zbiór przepisów, od którego zaczyna się wybór przepisu do posiłku.
        </p>
        <ol className="flex flex-col gap-3">
          {meals.map((meal, index) => {
            const path = `meals.${index}`;
            const label = `Posiłek ${index + 1}`;
            const id = (field: string) => `meal-${meal.key}-${field}`;
            return (
              <li
                key={meal.key}
                className="border-line bg-sheet rounded-control flex flex-col gap-3 border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold">{label}</h3>
                  <div className="flex">
                    <Button
                      variant="quiet"
                      size="icon"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      aria-label={`${label}: przesuń wyżej`}
                      title="Przesuń wyżej"
                    >
                      ↑
                    </Button>
                    <Button
                      variant="quiet"
                      size="icon"
                      disabled={index === meals.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label={`${label}: przesuń niżej`}
                      title="Przesuń niżej"
                    >
                      ↓
                    </Button>
                    <Button
                      variant="quiet"
                      size="md"
                      disabled={meals.length === 1}
                      onClick={() => {
                        markLayoutChanged();
                        setMeals((rows) => rows.filter((r) => r.key !== meal.key));
                      }}
                      aria-label={`Usuń: ${label.toLowerCase()}`}
                    >
                      Usuń
                    </Button>
                  </div>
                </div>
                <TextField
                  id={id("name")}
                  label={
                    <>
                      Nazwa<span className="sr-only"> ({label})</span>
                    </>
                  }
                  value={meal.name}
                  onChange={(e) => update(meal.key, { name: e.target.value })}
                  maxLength={limits.mealNameMaxLength}
                  autoComplete="off"
                  error={rowError(`${path}.name`)}
                />
                <Select
                  id={id("kind")}
                  size="lg"
                  label={
                    <>
                      Pora<span className="sr-only"> ({label})</span>
                    </>
                  }
                  options={TIME_KIND_OPTIONS}
                  value={meal.timeKind}
                  onValueChange={(value) => update(meal.key, { timeKind: value as TimeKind })}
                  error={rowError(`${path}.timeKind`)}
                />
                {meal.timeKind === "AT" ? (
                  <TextField
                    id={id("from")}
                    type="time"
                    label={
                      <>
                        Godzina<span className="sr-only"> ({label})</span>
                      </>
                    }
                    inputClassName="w-32"
                    value={meal.timeFrom}
                    onChange={(e) => update(meal.key, { timeFrom: e.target.value })}
                    error={rowError(`${path}.timeFrom`)}
                  />
                ) : null}
                {meal.timeKind === "RANGE" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      id={id("from")}
                      type="time"
                      label={
                        <>
                          Od<span className="sr-only"> ({label})</span>
                        </>
                      }
                      value={meal.timeFrom}
                      onChange={(e) => update(meal.key, { timeFrom: e.target.value })}
                      error={rowError(`${path}.timeFrom`)}
                    />
                    <TextField
                      id={id("to")}
                      type="time"
                      label={
                        <>
                          Do<span className="sr-only"> ({label})</span>
                        </>
                      }
                      value={meal.timeTo}
                      onChange={(e) => update(meal.key, { timeTo: e.target.value })}
                      error={rowError(`${path}.timeTo`)}
                    />
                  </div>
                ) : null}
                <Select
                  id={id("group")}
                  size="lg"
                  label={
                    <>
                      Grupa przepisów<span className="sr-only"> ({label})</span>
                    </>
                  }
                  placeholder="Wybierz grupę…"
                  options={groupOptions}
                  value={meal.groupId}
                  onValueChange={(value) => update(meal.key, { groupId: value })}
                  error={rowError(`${path}.groupId`)}
                />
              </li>
            );
          })}
        </ol>
        {fieldError(state, "meals") ? (
          <p className="text-margin text-sm font-bold">{fieldError(state, "meals")}</p>
        ) : null}
        {meals.length < limits.maxMeals ? (
          <div>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                const key = nextKey.current++;
                setMeals((rows) => [
                  ...rows,
                  { key, name: "", timeKind: "ANY", timeFrom: "", timeTo: "", groupId: "" },
                ]);
              }}
            >
              Dodaj posiłek
            </Button>
          </div>
        ) : (
          <p className="text-muted text-sm">Najwyżej {limits.maxMeals} posiłków.</p>
        )}
      </fieldset>
    </>
  );
}
