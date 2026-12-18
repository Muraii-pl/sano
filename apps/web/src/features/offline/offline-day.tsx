"use client";

import type { MealDto, MealState, OfflineSnapshotDto } from "@sano/core";
import { formatDayHeading, formatDayShort } from "@sano/core/format";
import { isPlanDate, offlineDay, offlineWeek } from "@sano/core/offline";
import { MAIN_CONTENT_ID, NotebookHeader, SwapIcon, buttonStyles } from "@sano/ui";
import { DayPlanView } from "@/features/day-plan/day-plan-view";
import { MealStateToggles } from "@/features/day-plan/meal-state-toggles";
import { WeekBar } from "@/features/day-plan/week-bar";
import { OFFLINE_HINT_ID } from "./offline-banner";

/**
 * Plan dnia offline: pasek tygodnia i plan wybranego dnia z migawki (te same widoki co online).
 * Dzień wybiera się w pamięci strony (online: ciasteczko), więc wybór nie przeżywa przeładowania.
 */
export function OfflineDay({
  snapshot,
  today,
  selected,
  onSelect,
  onMealState,
  busy,
}: {
  /** Migawka z nałożoną kolejką zmian. */
  snapshot: OfflineSnapshotDto;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
  /** Zjedzony / Pominięty / cofnięcie: do kolejki zmian (ADR 011 P7). */
  onMealState: (date: string, position: number, state: MealState) => void;
  /** Wysyłka kolejki w toku: przyciski czekają. */
  busy: boolean;
}) {
  const day = offlineDay(snapshot, selected, today);
  const week = offlineWeek(snapshot, selected, today);
  const selectDay = (formData: FormData) => {
    const date = String(formData.get("date") ?? "").slice(0, 10);
    if (isPlanDate(date)) onSelect(date);
  };
  const dates = snapshot.days.map((d) => d.date);
  return (
    <>
      <NotebookHeader
        title={formatDayHeading(selected, today)}
        description={snapshot.days[0]?.profileName}
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-6"
      >
        <WeekBar week={week} selectDay={selectDay} />
        {day ? (
          <DayPlanView
            day={day}
            mealActions={(meal, { canMarkEaten, eatenHintId }) => (
              // Ten sam formularz co online (przyciski `submit` ze stanem docelowym), ale zapis
              // do kolejki na urządzeniu zamiast Server Action.
              <form
                className="flex flex-col gap-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  const state = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)
                    ?.value as MealState | undefined;
                  if (state) onMealState(day.date, meal.position, state);
                }}
              >
                <MealStateToggles
                  mealName={meal.name}
                  state={meal.state}
                  hasRecipe={meal.recipe !== undefined}
                  canMarkEaten={canMarkEaten}
                  eatenHintId={eatenHintId}
                  leading={<ChooseRecipeUnavailable meal={meal} />}
                  pending={busy}
                />
              </form>
            )}
          />
        ) : (
          <p className="text-muted">
            Tego dnia nie ma w danych offline. Bez połączenia dostępne są dni od{" "}
            {formatDayShort(dates[0]!)} do {formatDayShort(dates.at(-1)!)}.
          </p>
        )}
      </main>
    </>
  );
}

/** Zmień / Wybierz przepis offline: pula przepisów jest tylko online (ADR 011, P5). */
function ChooseRecipeUnavailable({ meal }: { meal: MealDto }) {
  return (
    <button
      type="button"
      aria-disabled="true"
      aria-describedby={OFFLINE_HINT_ID}
      aria-label={`${meal.name}: ${meal.recipe ? "zmień przepis" : "wybierz przepis"}`}
      className={buttonStyles(
        meal.recipe ? { variant: "secondary", size: "fill" } : { size: "fill" },
      )}
    >
      {meal.recipe ? (
        <>
          <SwapIcon />
          Zmień
        </>
      ) : (
        "Wybierz przepis"
      )}
    </button>
  );
}
