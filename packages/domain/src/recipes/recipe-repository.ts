import type { RecipeGroupId, RecipeId } from "../shared/ids";
import type { Recipe, RecipeStatus } from "./recipe";
import type { RecipeGroup } from "./recipe-group";

export interface RecipeFilter {
  /** Przepisy przypisane do tej grupy. */
  readonly groupId?: RecipeGroupId;
  readonly status?: RecipeStatus;
  /** Fragment nazwy, bez rozróżniania wielkości liter. */
  readonly query?: string;
}

/** Port: odczyt i zapis przepisów. Implementacja w `packages/core` (infrastruktura). */
export interface RecipeRepository {
  findById(id: RecipeId): Promise<Recipe | null>;
  /** Posortowane po nazwie. */
  findAll(filter?: RecipeFilter): Promise<Recipe[]>;
  /**
   * Zapis całego agregatu (grupy, składniki, zamienniki) w jednej transakcji.
   * Bez `expected`: nowy przepis. Z nim: zmiana istniejącego, tylko jeśli w bazie nadal ma ten
   * status i (gdy podana) tę wersję (`Recipe.version`), inaczej konflikt: zapis ze starej karty nie
   * cofnie nowszych zmian ani publikacji.
   */
  save(recipe: Recipe, expected?: { status: RecipeStatus; version?: string }): Promise<void>;
  /**
   * Sama zmiana statusu (bez treści), tylko jeśli w bazie nadal jest `from` (inaczej konflikt).
   * O tym, czy przejście jest dozwolone, decyduje wcześniej domena. Zmienia wersję przepisu.
   */
  changeStatus(id: RecipeId, from: RecipeStatus, to: RecipeStatus): Promise<void>;
  /** Usunięcie, tylko jeśli w bazie nadal ma podany status (inaczej konflikt). */
  delete(id: RecipeId, expectedStatus: RecipeStatus): Promise<void>;
}

/** Port: słownik grup przepisów. */
export interface RecipeGroupRepository {
  /** Po nazwie (po polsku, liczby rosnąco: „Do 450 kcal” przed „Do 1000 kcal”). */
  findAll(): Promise<RecipeGroup[]>;
  findById(id: RecipeGroupId): Promise<RecipeGroup | null>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: RecipeGroupId): Promise<boolean>;
  save(group: RecipeGroup): Promise<void>;
  /**
   * Usuwa grupę razem z przypisaniami, ale tylko jeśli żaden przepis nie zostałby bez grupy
   * (reguła: co najmniej jedna). Sprawdzenie i usunięcie są atomowe (równoległe usunięcia dwóch
   * ostatnich grup przepisu nie przejdą obu). Zwraca przepisy, które blokują usunięcie (pusta
   * lista = usunięto).
   */
  deleteKeepingRecipesGrouped(id: RecipeGroupId): Promise<{ id: RecipeId; name: string }[]>;
  /** Liczba przepisów przypisanych do każdej grupy (brak klucza = 0). */
  countRecipes(ids: readonly RecipeGroupId[]): Promise<Map<RecipeGroupId, number>>;
}
