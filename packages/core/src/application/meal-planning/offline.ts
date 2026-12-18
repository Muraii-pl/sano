import {
  DomainError,
  MAX_MEALS_PER_DAY,
  MEAL_STATES,
  addDays,
  weekOf,
  type ProductRepository,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeRepository,
} from "@sano/domain";
import { z, ZodError } from "zod";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import type { OfflineRecipeDto } from "../recipes/offline-recipe";
import { toOfflineRecipeDto } from "../recipes/offline-recipe";
import { loadProductsFor } from "../recipes/product-lookup";
import type { Clock } from "./clock";
import type { ChangeMealState, GetDayPlan, GetWeek } from "./day-plan";
import { planDate } from "./day-plan";
import type { DayPlanDto, ShoppingListsDto } from "./dto";
import {
  OFFLINE_SCHEMA_VERSION,
  OFFLINE_SYNC_MAX_CHANGES,
  type OfflineChangeResultDto,
  type OfflineSnapshotDto,
} from "./offline-dto";
import { profileIdInput } from "./profile-input";
import type { GetShoppingLists, SetShoppingChecked } from "./shopping-list";

/**
 * Tryb offline tygodnia (ADR 011): migawka danych profilu do pamięci urządzenia i synchronizacja
 * zmian zrobionych bez sieci. Oba use case'y tylko składają istniejące: te same odczyty, reguły,
 * uprawnienia i sygnały listy zakupów co online.
 */

/** Ile tygodni od bieżącego trafia do migawki (bieżący i następny, pon–nd). */
const OFFLINE_WEEKS = 2;

interface SnapshotDeps {
  readonly clock: Clock;
  readonly week: GetWeek;
  readonly day: GetDayPlan;
  readonly shopping: GetShoppingLists;
  readonly recipes: RecipeRepository;
  readonly products: ProductRepository;
  readonly recipeGroups: RecipeGroupRepository;
}

export const offlineSnapshotInput = profileIdInput;
export type OfflineSnapshotInput = z.input<typeof offlineSnapshotInput>;

/** Use case: migawka offline profilu (bieżący i następny tydzień, przepisy z nich, listy zakupów). */
export class GetOfflineSnapshot {
  constructor(private readonly deps: SnapshotDeps) {}

  async execute(rawInput: OfflineSnapshotInput): Promise<OfflineSnapshotDto> {
    const { profileId } = offlineSnapshotInput.parse(rawInput);
    const today = this.deps.clock.today();
    const mondays = Array.from(
      { length: OFFLINE_WEEKS },
      (_, i) => weekOf(addDays(today, i * 7))[0]!,
    );
    const weeks = await Promise.all(
      mondays.map((monday, i) =>
        this.deps.week.execute({ profileId, date: i === 0 ? today : monday }),
      ),
    );
    // Po kolei: każdy dzień to kilka zapytań, a pula połączeń jest wspólna z resztą aplikacji.
    const days: DayPlanDto[] = [];
    for (const date of weeks.flatMap((w) => w.days.map((d) => d.date))) {
      days.push(await this.deps.day.execute({ profileId, date }));
    }
    const shopping = await this.deps.shopping.execute({ profileId });
    return {
      schemaVersion: OFFLINE_SCHEMA_VERSION,
      fetchedAt: this.deps.clock.now().toISOString(),
      today,
      profileId,
      weeks,
      days,
      recipes: await this.recipesFor(days, shopping),
      shopping,
    };
  }

  private async recipesFor(
    days: readonly DayPlanDto[],
    shopping: ShoppingListsDto,
  ): Promise<OfflineRecipeDto[]> {
    const lists = [shopping.own, ...shopping.shared].filter((list) => list !== undefined);
    const ids = new Set<string>([
      ...days.flatMap((d) => d.meals.flatMap((m) => (m.recipe ? [m.recipe.id] : []))),
      ...lists.flatMap((list) => list.recipes.map((r) => r.id)),
    ]);
    // Szkice nie otwierają się w aplikacji (jak `GetRecipeDetails`); archiwalne tak.
    const recipes = (await this.deps.recipes.findByIds([...ids] as RecipeId[])).filter((r) =>
      r.isViewableInApp(),
    );
    const [products, groups] = await Promise.all([
      loadProductsFor(recipes, this.deps.products),
      this.deps.recipeGroups.findAll(),
    ]);
    return recipes.map((recipe) =>
      toOfflineRecipeDto(
        recipe,
        products,
        // `findAll` zwraca grupy po nazwie, więc filtr zachowuje tę kolejność.
        groups.filter((g) => recipe.groupIds.includes(g.id)).map((g) => g.name),
      ),
    );
  }
}

const mealState = z.enum(MEAL_STATES);

/** Wpisy kolejki (typy w `offline-dto.ts`): każdy sprawdzany osobno. */
const mealStateChange = z.object({
  id: z.string().min(1).max(64),
  kind: z.literal("mealState"),
  date: planDate,
  position: z.number().int().min(1).max(MAX_MEALS_PER_DAY),
  state: mealState,
  from: mealState,
  profileVersion: z.iso.datetime(),
});

const shoppingCheckChange = z.object({
  id: z.string().min(1).max(64),
  kind: z.literal("shoppingCheck"),
  listId: z.uuid(),
  productId: z.uuid(),
  checked: z.boolean(),
});

export const offlineChange = z.discriminatedUnion("kind", [mealStateChange, shoppingCheckChange]);

export const syncOfflineChangesInput = profileIdInput.extend({
  /** Każdy wpis sprawdzany osobno: zły wpis odrzuca tylko siebie, nie całą kolejkę. */
  changes: z.array(z.unknown()).max(OFFLINE_SYNC_MAX_CHANGES),
});
export type SyncOfflineChangesInput = z.input<typeof syncOfflineChangesInput>;

interface SyncDeps {
  readonly changeMealState: ChangeMealState;
  readonly setShoppingChecked: SetShoppingChecked;
}

/**
 * Use case: zapis zmian z kolejki offline, po kolei, przez istniejące use case'y (walidacja,
 * reguły domeny, uprawnienia, sygnał SSE po zapisie). Zmiany są bezwzględne, więc powtórzenie
 * już zapisanej przechodzi. Błąd inny niż reguła albo konflikt (np. baza niedostępna) przerywa
 * synchronizację: urządzenie zostawia wtedy kolejkę na następną próbę.
 */
export class SyncOfflineChanges {
  constructor(private readonly deps: SyncDeps) {}

  async execute(rawInput: SyncOfflineChangesInput): Promise<OfflineChangeResultDto[]> {
    const { profileId, changes } = syncOfflineChangesInput.parse(rawInput);
    const results: OfflineChangeResultDto[] = [];
    for (const raw of changes) {
      const parsed = offlineChange.safeParse(raw);
      if (!parsed.success) {
        results.push({ id: rawId(raw), status: "rejected", message: "Nieznany format zmiany." });
        continue;
      }
      results.push(await this.apply(profileId, parsed.data));
    }
    return results;
  }

  private async apply(
    profileId: string,
    change: z.output<typeof offlineChange>,
  ): Promise<OfflineChangeResultDto> {
    try {
      if (change.kind === "mealState") {
        await this.deps.changeMealState.execute({
          profileId,
          date: change.date,
          position: change.position,
          state: change.state,
          from: change.from,
          profileVersion: change.profileVersion,
        });
      } else {
        await this.deps.setShoppingChecked.execute({
          profileId,
          listId: change.listId,
          productId: change.productId,
          checked: change.checked,
        });
      }
      return { id: change.id, status: "applied" };
    } catch (error) {
      if (error instanceof ConflictError) {
        // Odhaczenie jest bezwzględne i nie ma konfliktu treści (ADR 010): `ConflictError` to tu
        // tylko kolizja wersji listy z równoległym zapisem, której nie rozwiązało ponowienie.
        // Wpis zostaje w kolejce na następną próbę, zamiast przepaść z komunikatem.
        if (change.kind === "shoppingCheck") return { id: change.id, status: "retry" };
        return { id: change.id, status: "conflict", message: error.message };
      }
      if (
        error instanceof NotFoundError ||
        error instanceof DomainError ||
        error instanceof ValidationError ||
        error instanceof ZodError
      ) {
        return { id: change.id, status: "rejected", message: rejectionMessage(error) };
      }
      throw error;
    }
  }
}

function rawId(raw: unknown): string {
  const id = typeof raw === "object" && raw !== null ? (raw as { id?: unknown }).id : undefined;
  return typeof id === "string" ? id.slice(0, 64) : "";
}

function rejectionMessage(error: Error): string {
  if (error instanceof NotFoundError) {
    return error.resource === "Lista zakupów"
      ? "Lista zakupów już nie istnieje albo nie jest Ci udostępniona."
      : `${error.resource}: nie istnieje.`;
  }
  if (error instanceof ZodError) return "Niepoprawne dane zmiany.";
  return error.message;
}
