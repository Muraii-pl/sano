import {
  Nutrition,
  addDays,
  canMarkEatenOn,
  compareWithKcalGoal,
  totalsByState,
  weekOf,
  type MealState,
} from "@sano/domain";
import type { DayPlanDto, ShoppingListDto, WeekDto } from "./dto";
import type { OfflineChange, OfflineSnapshotDto } from "./offline-dto";

/**
 * Widok offline z migawki (ADR 011): dzień i tydzień dla daty wybranej na urządzeniu. Migawka ma
 * „dziś” z chwili pobrania, a offline czas płynie dalej, więc „dziś” i „można oznaczyć jako
 * zjedzony” liczy się od nowa (reguła domeny). Czyste funkcje: działają w przeglądarce.
 */

/** Dzisiejsza data RRRR-MM-DD według zegara i strefy urządzenia (offline nie ma zegara serwera). */
export function todayOnDevice(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Plan dnia z migawki z „dziś” urządzenia, bez zdjęć (P12). `undefined`: dnia nie ma w migawce.
 */
export function offlineDay(
  snapshot: OfflineSnapshotDto,
  date: string,
  today: string,
): DayPlanDto | undefined {
  const day = snapshot.days.find((d) => d.date === date);
  if (!day) return undefined;
  return {
    ...day,
    today: date === today,
    canMarkEaten: canMarkEatenOn(date, today),
    meals: day.meals.map((meal) =>
      meal.recipe ? { ...meal, recipe: { ...meal.recipe, imageUrl: undefined } } : meal,
    ),
  };
}

/**
 * Pasek tygodnia dla dnia wybranego offline. Dni spoza migawki mają same daty (bez przepisów
 * i kcal), żeby strzałki i kalendarz działały, a widok dnia powie, że danych nie ma.
 */
export function offlineWeek(
  snapshot: OfflineSnapshotDto,
  selected: string,
  today: string,
): WeekDto {
  const known = new Map(snapshot.weeks.flatMap((w) => w.days).map((d) => [d.date, d]));
  return {
    today,
    selected,
    previousWeek: addDays(selected, -7),
    nextWeek: addDays(selected, 7),
    days: weekOf(selected).map(
      (date) => known.get(date) ?? { date, hasRecipes: false, plannedKcal: 0 },
    ),
  };
}

/**
 * Migawka z naniesionymi zmianami z kolejki (P7): widok offline pokazuje stan po zmianie, zanim
 * trafi ona na serwer. Sumy dnia liczy reguła domeny (`totalsByState`), jak na serwerze; dzień ze
 * zmianą jest już zapisany (na serwerze zapisze go pierwsza zmiana), więc pasek tygodnia dostaje
 * jego zaplanowane kcal. Sama migawka zostaje bez zmian: to ostatni stan z serwera.
 */
export function withOfflineChanges(
  snapshot: OfflineSnapshotDto,
  changes: readonly OfflineChange[],
): OfflineSnapshotDto {
  if (changes.length === 0) return snapshot;
  const states = new Map<string, MealState>();
  const checks = new Map<string, boolean>();
  for (const change of changes) {
    if (change.kind === "mealState") states.set(`${change.date}:${change.position}`, change.state);
    else checks.set(`${change.listId}:${change.productId}`, change.checked);
  }
  const changedDays = new Map<string, DayPlanDto>();
  const days = snapshot.days.map((day) => {
    if (!day.meals.some((m) => states.has(`${day.date}:${m.position}`))) return day;
    const meals = day.meals.map((meal) => {
      const state = states.get(`${day.date}:${meal.position}`);
      return state ? { ...meal, state } : meal;
    });
    const { planned, eaten } = totalsByState(
      meals.flatMap((m) =>
        m.nutrition ? [{ state: m.state, nutrition: Nutrition.of(m.nutrition) }] : [],
      ),
    );
    const changed: DayPlanDto = {
      ...day,
      saved: true,
      meals,
      planned: { ...planned },
      eaten: { ...eaten },
      plannedVsGoal: compareWithKcalGoal(planned.kcal, day.dailyKcalGoal),
      eatenVsGoal: compareWithKcalGoal(eaten.kcal, day.dailyKcalGoal),
    };
    changedDays.set(day.date, changed);
    return changed;
  });
  const checkList = (list: ShoppingListDto): ShoppingListDto => ({
    ...list,
    items: list.items.map((item) => {
      const checked = checks.get(`${list.id}:${item.productId}`);
      return checked === undefined ? item : { ...item, checked };
    }),
  });
  return {
    ...snapshot,
    days,
    weeks: snapshot.weeks.map((week) => ({
      ...week,
      days: week.days.map((d) => {
        const changed = changedDays.get(d.date);
        return changed ? { ...d, plannedKcal: changed.planned.kcal } : d;
      }),
    })),
    shopping: {
      ...snapshot.shopping,
      own: snapshot.shopping.own && checkList(snapshot.shopping.own),
      shared: snapshot.shopping.shared.map(checkList),
    },
  };
}
