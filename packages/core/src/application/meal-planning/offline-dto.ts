import type { MealState } from "@sano/domain";
import type { OfflineRecipeDto } from "../recipes/offline-recipe";
import type { DayPlanDto, ShoppingListsDto, WeekDto } from "./dto";

/**
 * Format migawki i kolejki trybu offline (ADR 011). Bez zależności serwerowych: te same typy
 * i stałe czyta przeglądarka (`@sano/core/offline`).
 */

/** Wersja formatu migawki i kolejki zmian. Zmiana formatu = nowa wersja (urządzenie pobiera od nowa). */
export const OFFLINE_SCHEMA_VERSION = 1;

/** Najwięcej zmian w jednej synchronizacji (kolejka z jednego urządzenia jest dużo krótsza). */
export const OFFLINE_SYNC_MAX_CHANGES = 200;

export interface OfflineSnapshotDto {
  schemaVersion: number;
  /** Chwila pobrania (ISO), do „dane z …” w widoku offline. */
  fetchedAt: string;
  /** „Dziś” w strefie aplikacji w chwili pobrania. */
  today: string;
  profileId: string;
  /** Tygodnie pon–nd od bieżącego, do paska dni. */
  weeks: WeekDto[];
  /** Plan każdego dnia z `weeks` (dzień niezapisany = podgląd z szablonu, jak online). */
  days: DayPlanDto[];
  /** Przepisy z tych dni i z list zakupów, z produktami do przeliczenia porcji na urządzeniu. */
  recipes: OfflineRecipeDto[];
  /** Listy zakupów jak na ekranie „Zakupy” (własna i udostępnione). */
  shopping: ShoppingListsDto;
}

/** Zmiana stanu posiłku zrobiona offline: stan docelowy i stan widziany przed zmianą. */
export interface OfflineMealStateChange {
  id: string;
  kind: "mealState";
  date: string;
  position: number;
  state: MealState;
  from: MealState;
  /** Wersja szablonu z migawki: niezapisany dzień musi powstać z tego samego szablonu. */
  profileVersion: string;
}

/** Odhaczenie albo odznaczenie produktu na liście (wartość docelowa). */
export interface OfflineShoppingCheckChange {
  id: string;
  kind: "shoppingCheck";
  listId: string;
  productId: string;
  checked: boolean;
}

export type OfflineChange = OfflineMealStateChange | OfflineShoppingCheckChange;

/**
 * Wynik jednej zmiany: `applied` zapisana (albo już taka była), `conflict` ktoś zmienił to samo
 * w międzyczasie (zmiana przepada), `rejected` nie da się jej zapisać (np. lista nie istnieje,
 * posiłek przyszłego dnia, zły format), `retry` chwilowa kolizja zapisu (wpis zostaje w kolejce).
 * Pozostałe wpisy urządzenie usuwa z kolejki.
 */
export interface OfflineChangeResultDto {
  id: string;
  status: "applied" | "conflict" | "rejected" | "retry";
  message?: string;
}
