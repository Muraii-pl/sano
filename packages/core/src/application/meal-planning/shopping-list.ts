import { randomUUID } from "node:crypto";
import {
  DayPlan,
  DomainError,
  SHOPPING_DAYS_OPTIONS,
  SHOPPING_LIST_MAX_DAYS,
  SHOPPING_LIST_MAX_SERVINGS,
  ShoppingList,
  buildShoppingList,
  choosableShoppingDays,
  shoppingDays,
  type DayPlanId,
  type DayPlanRepository,
  type MealSlotId,
  type ProductId,
  type ProductRepository,
  type Profile,
  type ProfileId,
  type ProfileRepository,
  type RecipeId,
  type RecipeRepository,
  type ShoppingListContents,
  type ShoppingListId,
  type ShoppingListRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import { publishAfterSave, type ShoppingListEvents } from "../shopping-list-events";
import type { Clock } from "./clock";
import { loadProfile, loadRecipesFor, planDate } from "./day-plan";
import type { ProfileSummaryDto, ShoppingListDto, ShoppingListsDto } from "./dto";
import { profileIdInput } from "./profile-input";

/**
 * Lista zakupów z planu (decyzje 2026-12-14). Lista zapisuje tylko decyzje użytkownika, a pozycje
 * liczy domena (`buildShoppingList`) z planu właściciela przy każdym odczycie.
 * `profileId` we wszystkich wejściach to profil, który działa: aplikacja bierze go ze swojej
 * tożsamości (dziś ciasteczko profilu, po dodaniu logowania sesja), nigdy z pól formularza.
 * Uprawnienia (właściciel / osoba z udostępnieniem) sprawdza agregat.
 */

interface ShoppingDeps {
  readonly shoppingLists: ShoppingListRepository;
  readonly profiles: ProfileRepository;
  readonly dayPlans: DayPlanRepository;
  readonly recipes: RecipeRepository;
  readonly products: ProductRepository;
  readonly events: ShoppingListEvents;
  readonly clock: Clock;
}

/** Plany właściciela na dni listy; dzień bez zapisu to podgląd z szablonu (bez przepisów). */
async function loadPlans(deps: ShoppingDeps, owner: Profile, dates: readonly string[]) {
  const saved = await deps.dayPlans.findInRange(owner.id, dates[0]!, dates.at(-1)!);
  const byDate = new Map(saved.map((plan) => [plan.date, plan]));
  return dates.map(
    (date) =>
      byDate.get(date) ??
      DayPlan.fromTemplate(
        randomUUID() as DayPlanId,
        owner,
        date,
        () => randomUUID() as MealSlotId,
      ),
  );
}

/** Pozycje listy na podane dni (domyślnie dni listy). */
async function contentsOf(
  deps: ShoppingDeps,
  list: ShoppingList,
  owner: Profile,
): Promise<ShoppingListContents> {
  const plans = await loadPlans(deps, owner, list.dates);
  const { recipes, products } = await loadRecipesFor(plans, deps.recipes, deps.products);
  return buildShoppingList(list, plans, recipes, products);
}

function toDto(
  list: ShoppingList,
  actor: ProfileId,
  contents: ShoppingListContents,
  names: ReadonlyMap<ProfileId, string>,
): ShoppingListDto {
  const access = list.accessFor(actor);
  const summary = (id: ProfileId): ProfileSummaryDto => ({ id, name: names.get(id) ?? "?" });
  return {
    id: list.id,
    access: access === "OWNER" ? "OWNER" : "SHARED",
    owner: summary(list.ownerId),
    dates: [...list.dates],
    recipes: contents.recipes.map((r) => ({
      id: r.recipe.id,
      name: r.recipe.name,
      plannedMeals: r.plannedMeals,
      servings: r.servings,
      overridden: r.overridden,
    })),
    items: contents.items.map((item) => ({
      productId: item.product.id,
      name: item.product.name,
      grams: item.grams.value,
      measure:
        item.measure && item.measureQuantity !== undefined
          ? { name: item.measure.name, quantity: item.measureQuantity }
          : undefined,
      checked: item.checked,
      sources: item.sources.map((s) => ({
        recipeId: s.recipe.id,
        recipeName: s.recipe.name,
        grams: s.grams.value,
      })),
    })),
    mealsWithoutRecipe: contents.mealsWithoutRecipe,
    sharedWith: access === "OWNER" ? [...list.sharedWith].map(summary) : [],
  };
}

export const shoppingListsInput = profileIdInput.extend({
  /** Dzień wybrany w planie (opcje dni liczą się od niego; brak = dziś). */
  date: planDate.optional(),
});
export type ShoppingListsInput = z.input<typeof shoppingListsInput>;

/** Use case: lista profilu i listy udostępnione mu przez innych, z pozycjami z planu. */
export class GetShoppingLists {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: ShoppingListsInput): Promise<ShoppingListsDto> {
    const input = shoppingListsInput.parse(rawInput);
    const actor = input.profileId as ProfileId;
    await loadProfile(this.deps.profiles, actor);
    const [own, shared, profiles] = await Promise.all([
      this.deps.shoppingLists.findByOwner(actor),
      this.deps.shoppingLists.findSharedWith(actor),
      this.deps.profiles.findAll(),
    ]);
    const byId = new Map(profiles.map((p) => [p.id, p] as const));
    const names = new Map(profiles.map((p) => [p.id, p.name] as const));
    const describe = async (list: ShoppingList) => {
      const owner = byId.get(list.ownerId);
      if (!owner) return undefined; // właściciel usunięty między odczytami (kaskada usunie listę)
      return toDto(list, actor, await contentsOf(this.deps, list, owner), names);
    };
    const selected = input.date ?? this.deps.clock.today();
    const [ownDto, sharedDtos] = await Promise.all([
      own ? describe(own) : undefined,
      Promise.all(shared.map(describe)),
    ]);
    return {
      own: ownDto,
      shared: sharedDtos.filter((dto) => dto !== undefined),
      days: {
        selected,
        week: shoppingDays("WEEK", selected),
        fortnight: shoppingDays("FORTNIGHT", selected),
        choosable: choosableShoppingDays(selected),
      },
      otherProfiles: profiles
        .filter((p) => p.id !== actor)
        .map((p) => ({ id: p.id, name: p.name })),
    };
  }
}

/**
 * Wejście zmian listy: profil, który działa, i opcjonalne `origin`, czyli identyfikator karty,
 * z której przyszła zmiana. Ta karta odświeża się po akcji sama, więc pomija własny sygnał SSE.
 */
const actorInput = profileIdInput.extend({ origin: z.string().max(64).optional() });

/** Opcja dni z formularza: ten tydzień, 14 dni albo wybrane dni (`dates`). */
const daysInput = actorInput.extend({
  /** Dzień, od którego liczą się opcje (ten sam co na ekranie). */
  selected: planDate,
  option: z.string().pipe(z.enum(SHOPPING_DAYS_OPTIONS, "Wybierz dni listy")),
  dates: z
    .array(planDate)
    .max(SHOPPING_LIST_MAX_DAYS * 2)
    .default([]),
});

function datesFrom(input: z.output<typeof daysInput>): string[] {
  if (input.option === "CHOSEN" && input.dates.length === 0) {
    throw new ValidationError({ dates: "Zaznacz co najmniej jeden dzień" });
  }
  return shoppingDays(input.option, input.selected, input.dates);
}

export const createShoppingListInput = daysInput.extend({
  /** Zgoda na zastąpienie bieżącej listy („Nowa lista” z potwierdzeniem). */
  replace: z.boolean().default(false),
});
export type CreateShoppingListInput = z.input<typeof createShoppingListInput>;

/** Use case: nowa lista właściciela; bieżąca lista znika tylko za zgodą (`replace`). */
export class CreateShoppingList {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: CreateShoppingListInput): Promise<void> {
    const input = createShoppingListInput.parse(rawInput);
    const actor = input.profileId as ProfileId;
    await loadProfile(this.deps.profiles, actor);
    const dates = datesFrom(input);
    const current = await this.deps.shoppingLists.findByOwner(actor);
    if (current && !input.replace) {
      throw new ConflictError("Masz już listę zakupów. Odśwież stronę.");
    }
    current?.assertCanDelete(actor);
    const list = ShoppingList.start(randomUUID() as ShoppingListId, actor, dates);
    await this.deps.shoppingLists.save(list, current ?? undefined);
    // Odbiorcy poprzedniej listy ją tracą: też dostają sygnał.
    await publishAfterSave(this.deps.events, [actor, ...(current?.sharedWith ?? [])], input.origin);
  }
}

const listInput = actorInput.extend({ listId: z.uuid() });

async function findAccessible(
  deps: ShoppingDeps,
  input: z.output<typeof listInput>,
): Promise<ShoppingList> {
  const list = await deps.shoppingLists.findById(input.listId as ShoppingListId);
  if (!list || list.accessFor(input.profileId as ProfileId) === "NONE") {
    throw new NotFoundError("Lista zakupów", input.listId);
  }
  return list;
}

/**
 * Zmiana listy dostępnej profilowi. Zmiany są bezwzględne (ustaw porcje, zaznacz produkt), więc
 * konflikt wersji (druga osoba zmieniła listę w tej samej chwili) ponawiamy raz na świeżym stanie.
 * Lista niedostępna dla profilu wygląda jak nieistniejąca. Powiadomienie dopiero po udanym
 * zapisie, poza pętlą ponowień. Zwraca listę przed zmianą i po niej.
 */
async function changeList(
  deps: ShoppingDeps,
  input: z.output<typeof listInput>,
  change: (list: ShoppingList, actor: ProfileId) => ShoppingList | Promise<ShoppingList>,
): Promise<{ before: ShoppingList; after: ShoppingList }> {
  const actor = input.profileId as ProfileId;
  for (let attempt = 1; ; attempt++) {
    const before = await findAccessible(deps, input);
    let after: ShoppingList;
    try {
      after = await change(before, actor);
      await deps.shoppingLists.save(after);
    } catch (error) {
      if (attempt === 1 && error instanceof ConflictError) continue;
      throw error;
    }
    await publishAfterSave(deps.events, [before.ownerId], input.origin);
    return { before, after };
  }
}

/** Pozycje listy z planu właściciela (np. do sprawdzenia, czy przepis jest na liście). */
async function currentContents(deps: ShoppingDeps, list: ShoppingList) {
  return contentsOf(deps, list, await loadProfile(deps.profiles, list.ownerId));
}

export const changeShoppingDaysInput = daysInput.extend({ listId: z.uuid() });
export type ChangeShoppingDaysInput = z.input<typeof changeShoppingDaysInput>;

/** Use case: nowe dni listy (tylko właściciel); porcje i odhaczenia zostają, gdzie pasują. */
export class ChangeShoppingDays {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: ChangeShoppingDaysInput): Promise<void> {
    const input = changeShoppingDaysInput.parse(rawInput);
    const dates = datesFrom(input);
    await changeList(this.deps, input, async (list, actor) => {
      // Co będzie na liście z nowych dni, liczone bez ręcznych porcji: przepis z 0 porcji
      // nie daje pozycji, a jego odhaczenia mają zostać, bo przepis zostaje na liście.
      const preview = ShoppingList.restore({ ...propsOf(list), dates, servings: new Map() });
      const contents = await currentContents(this.deps, preview);
      return list.changeDates(actor, dates, {
        recipeIds: new Set(contents.recipes.map((r) => r.recipe.id)),
        productIds: new Set(contents.items.map((i) => i.product.id)),
      });
    });
  }
}

function propsOf(list: ShoppingList) {
  return {
    id: list.id,
    ownerId: list.ownerId,
    dates: list.dates,
    servings: list.servings,
    checked: list.checked,
    sharedWith: list.sharedWith,
    version: list.version,
  };
}

/** Komunikat, gdy formularz wskazał coś, czego już nie ma na liście (np. zmienił się plan). */
const GONE_FROM_LIST = "Tego już nie ma na liście (zmienił się plan). Odśwież stronę.";

export const setShoppingServingsInput = listInput.extend({
  recipeId: z.uuid(),
  servings: z.coerce
    .number()
    .int("Porcje: liczba całkowita")
    .min(0, `Porcje: od 0 do ${SHOPPING_LIST_MAX_SERVINGS}`)
    .max(SHOPPING_LIST_MAX_SERVINGS, `Porcje: od 0 do ${SHOPPING_LIST_MAX_SERVINGS}`),
});
export type SetShoppingServingsInput = z.input<typeof setShoppingServingsInput>;

/**
 * Use case: porcje przepisu ustawione ręcznie (wartość docelowa z przycisku −/+). Tylko przepis,
 * który jest na liście (zaplanowany w jej dniach): Server Action to publiczny endpoint.
 */
export class SetShoppingServings {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: SetShoppingServingsInput): Promise<void> {
    const input = setShoppingServingsInput.parse(rawInput);
    await changeList(this.deps, input, async (list, actor) => {
      const contents = await currentContents(this.deps, list);
      if (!contents.recipes.some((r) => r.recipe.id === input.recipeId)) {
        throw new DomainError(GONE_FROM_LIST);
      }
      return list.setServings(actor, input.recipeId as RecipeId, input.servings);
    });
  }
}

export const resetShoppingServingsInput = listInput.extend({ recipeId: z.uuid() });
export type ResetShoppingServingsInput = z.input<typeof resetShoppingServingsInput>;

/** Use case: powrót do porcji z planu (usunięcie wpisu; nieznany przepis niczego nie zmienia). */
export class ResetShoppingServings {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: ResetShoppingServingsInput): Promise<void> {
    const input = resetShoppingServingsInput.parse(rawInput);
    await changeList(this.deps, input, (list, actor) =>
      list.resetServings(actor, input.recipeId as RecipeId),
    );
  }
}

export const setShoppingCheckedInput = listInput.extend({
  productId: z.uuid(),
  checked: z.boolean(),
});
export type SetShoppingCheckedInput = z.input<typeof setShoppingCheckedInput>;

/**
 * Use case: odhaczenie albo odznaczenie produktu (wartość docelowa). Zaznaczyć można tylko
 * produkt z pozycji listy; odznaczyć zawsze (także odhaczenie produktu, który wypadł z planu).
 */
export class SetShoppingChecked {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: SetShoppingCheckedInput): Promise<void> {
    const input = setShoppingCheckedInput.parse(rawInput);
    await changeList(this.deps, input, async (list, actor) => {
      if (input.checked) {
        const contents = await currentContents(this.deps, list);
        if (!contents.items.some((i) => i.product.id === input.productId)) {
          throw new DomainError(GONE_FROM_LIST);
        }
      }
      return list.setChecked(actor, input.productId as ProductId, input.checked);
    });
  }
}

export type ClearShoppingCheckedInput = z.input<typeof listInput>;

/** Use case: „Wyczyść zaznaczenia”. */
export class ClearShoppingChecked {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: ClearShoppingCheckedInput): Promise<void> {
    const input = listInput.parse(rawInput);
    await changeList(this.deps, input, (list, actor) => list.clearChecked(actor));
  }
}

export const shareShoppingListInput = listInput.extend({
  /** Pełny zbiór profili, którym lista ma być udostępniona. */
  profileIds: z.array(z.uuid()).max(100),
});
export type ShareShoppingListInput = z.input<typeof shareShoppingListInput>;

/**
 * Use case: komu udostępnić listę (tylko właściciel, tylko istniejące profile). Odbiorcy, którzy
 * listę dostali albo stracili, dostają sygnał na własnym kanale: jeszcze nie słuchali właściciela
 * albo przestaną (`WatchShoppingLists` przelicza wtedy, kogo słuchać).
 */
export class ShareShoppingList {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: ShareShoppingListInput): Promise<void> {
    const input = shareShoppingListInput.parse(rawInput);
    const known = new Set((await this.deps.profiles.findAll()).map((p) => p.id as string));
    if (input.profileIds.some((id) => !known.has(id))) {
      // Nie `NotFoundError("Profil")`: to nie profil, który działa, tylko zła wartość w polu.
      throw new ValidationError({
        profileIds: "Jednego z wybranych profili już nie ma. Odśwież stronę.",
      });
    }
    const sharedWith = new Set(input.profileIds as ProfileId[]);
    const { before, after } = await changeList(this.deps, input, (list, actor) =>
      list.shareWith(actor, sharedWith),
    );
    const changed = [
      ...[...after.sharedWith].filter((id) => !before.sharedWith.has(id)),
      ...[...before.sharedWith].filter((id) => !after.sharedWith.has(id)),
    ];
    await publishAfterSave(this.deps.events, changed, input.origin);
  }
}

export type DeleteShoppingListInput = z.input<typeof listInput>;

/** Use case: usunięcie listy (tylko właściciel). */
export class DeleteShoppingList {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(rawInput: DeleteShoppingListInput): Promise<void> {
    const input = listInput.parse(rawInput);
    const list = await findAccessible(this.deps, input);
    list.assertCanDelete(input.profileId as ProfileId);
    await this.deps.shoppingLists.delete(list);
    await publishAfterSave(this.deps.events, [list.ownerId, ...list.sharedWith], input.origin);
  }
}

export const watchShoppingListsInput = profileIdInput;
export type WatchShoppingListsInput = z.input<typeof watchShoppingListsInput>;

/**
 * Use case: słuchanie zmian list, które profil widzi (własna i udostępnione), do odświeżania
 * na żywo (SSE). Zmiana planu właściciela też przychodzi tym kanałem. Sygnał na własnym kanale
 * profilu (jego lista, jego plan, udostępnienie mu albo odebranie listy) przelicza, których
 * właścicieli słuchać, zanim przekaże sygnał dalej. `onChange` dostaje `origin` zmiany.
 */
export class WatchShoppingLists {
  constructor(private readonly deps: ShoppingDeps) {}

  async execute(
    rawInput: WatchShoppingListsInput,
    onChange: (origin: string | undefined) => void,
  ): Promise<() => void> {
    const input = watchShoppingListsInput.parse(rawInput);
    const actor = input.profileId as ProfileId;
    await loadProfile(this.deps.profiles, actor);
    let closed = false;
    let unsubscribeOwners = () => {};
    const subscribeOwners = async () => {
      const shared = await this.deps.shoppingLists.findSharedWith(actor);
      const owners = shared.map((l) => l.ownerId).filter((id) => id !== actor);
      // Własna funkcja dla każdej subskrypcji: port może trzymać słuchaczy w zbiorze, a wtedy
      // ta sama funkcja w nowej subskrypcji zniknęłaby razem ze starą przy jej wypisaniu.
      const next = await this.deps.events.subscribe(owners, (origin) => onChange(origin));
      if (closed) return next();
      // Najpierw nowa subskrypcja, potem wypisanie starej: bez okna, w którym nikt nie słucha.
      unsubscribeOwners();
      unsubscribeOwners = next;
    };
    const unsubscribeSelf = await this.deps.events.subscribe([actor], (origin) => {
      subscribeOwners()
        .catch((error: unknown) => console.error("Nie udało się odświeżyć subskrypcji", error))
        .finally(() => onChange(origin));
    });
    try {
      await subscribeOwners();
    } catch (error) {
      unsubscribeSelf();
      throw error;
    }
    return () => {
      closed = true;
      unsubscribeSelf();
      unsubscribeOwners();
    };
  }
}
