import type { KcalGoalStatus, MealState, MealTimeValues, NutritionValues } from "@sano/domain";

/** DTO planowania posiłków dla web: zwykłe obiekty, bez klas domenowych i bez zaokrągleń. */

export type { KcalGoalStatus, MealState, MealTimeValues };

export interface ProfileSummaryDto {
  id: string;
  name: string;
}

export interface TemplateMealDto {
  name: string;
  time: MealTimeValues;
  groupId: string;
}

export interface ProfileDto {
  id: string;
  name: string;
  dailyKcalGoal: number;
  /** Wersja do kontroli równoległych zapisów: formularz odsyła ją przy zapisie. */
  version: string;
  meals: TemplateMealDto[];
}

export interface MealRecipeDto {
  id: string;
  name: string;
  imageUrl?: string;
  /** Czy przepis jest jeszcze w aplikacji (archiwalny zostaje w zapisanym dniu). */
  listed: boolean;
  nutritionPerServing: NutritionValues;
}

export interface MealDto {
  /** 1..N; identyfikuje posiłek w adresie wyboru przepisu (`/posilek/N`). */
  position: number;
  name: string;
  time: MealTimeValues;
  /** Grupa z szablonu (brak, jeśli usunięta ze słownika po zapisaniu dnia). */
  groupId?: string;
  groupName?: string;
  state: MealState;
  servings: number;
  /** Brak = „Wybierz przepis”. */
  recipe?: MealRecipeDto;
  /** Makro dla liczby porcji posiłku (brak bez przepisu). */
  nutrition?: NutritionValues;
}

export interface DayPlanDto {
  /** Wybrany dzień RRRR-MM-DD. */
  date: string;
  /** Czy to dziś (w strefie aplikacji). */
  today: boolean;
  /** Czy posiłki tego dnia można oznaczyć jako zjedzone (dziś i wstecz, reguła z domeny). */
  canMarkEaten: boolean;
  /** Czy dzień jest zapisany (inaczej podgląd z szablonu; zapisze go pierwsza zmiana). */
  saved: boolean;
  /**
   * Wersja profilu (szablonu), z której powstał podgląd. Zmiana planu odsyła ją razem z datą,
   * żeby nie zapisać zmiany w innym dniu albo według innego szablonu niż na ekranie.
   */
  profileVersion: string;
  profileName: string;
  dailyKcalGoal: number;
  meals: MealDto[];
  /** Suma posiłków niepominiętych. */
  planned: NutritionValues;
  /** Suma posiłków zjedzonych. */
  eaten: NutritionValues;
  /** Zaplanowane kcal na tle celu (reguła z domeny: `compareWithKcalGoal`). */
  plannedVsGoal: { difference: number; status: KcalGoalStatus; ratio: number };
  /** Zjedzone kcal na tle celu (główna liczba podsumowania dnia). */
  eatenVsGoal: { difference: number; status: KcalGoalStatus; ratio: number };
}

/** Dzień w pasku tygodnia. */
export interface WeekDayDto {
  date: string;
  /** Czy dzień ma choć jeden posiłek z przepisem. */
  hasRecipes: boolean;
  /** Zaplanowane kcal (bez pominiętych); 0 bez zapisanego planu. */
  plannedKcal: number;
}

/** Tydzień pon–nd z wybranym dniem. */
export interface WeekDto {
  /** Dziś w strefie aplikacji. */
  today: string;
  selected: string;
  /** Ten sam dzień tygodnia tydzień wcześniej / później (strzałki paska). */
  previousWeek: string;
  nextWeek: string;
  /** 7 dni od poniedziałku do niedzieli. */
  days: WeekDayDto[];
}
