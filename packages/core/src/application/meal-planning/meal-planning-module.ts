import type { Repositories } from "../repositories";
import type { ShoppingListEvents } from "../shopping-list-events";
import type { Clock } from "./clock";
import { CreateProfile, GetProfile, ListProfiles, UpdateProfile } from "./profiles";
import { ChangeMealState, ChooseMealRecipe, GetDayPlan, GetWeek, ResolveDay } from "./day-plan";
import {
  ChangeShoppingDays,
  ClearShoppingChecked,
  CreateShoppingList,
  DeleteShoppingList,
  GetShoppingLists,
  ResetShoppingServings,
  SetShoppingChecked,
  SetShoppingServings,
  ShareShoppingList,
  WatchShoppingLists,
} from "./shopping-list";

/** Kontekst planowania: profile z szablonem posiłków (zakłada je użytkownik w web, ADR 005). */
export function createProfiles({
  profiles,
  recipeGroups,
}: Pick<Repositories, "profiles" | "recipeGroups">) {
  return {
    list: new ListProfiles(profiles),
    get: new GetProfile(profiles),
    create: new CreateProfile(profiles, recipeGroups),
    update: new UpdateProfile(profiles, recipeGroups),
  };
}

/**
 * Kontekst planowania: plan wybranego dnia, tydzień do paska dni, wybór przepisu i stan posiłku
 * (Zjedzony / Pominięty). Posiłek to zawsze 1 porcja, bez zmiany porcji w planie.
 */
export function createDayPlanning(
  {
    profiles,
    dayPlans,
    recipes,
    recipeGroups,
    products,
  }: Pick<Repositories, "profiles" | "dayPlans" | "recipes" | "recipeGroups" | "products">,
  clock: Clock,
  events: ShoppingListEvents,
) {
  const deps = { profiles, dayPlans, clock, events };
  return {
    resolve: new ResolveDay(clock),
    get: new GetDayPlan(deps, recipes, recipeGroups, products),
    week: new GetWeek(deps, recipes, products),
    chooseRecipe: new ChooseMealRecipe(deps, recipes),
    changeState: new ChangeMealState(deps),
  };
}

/**
 * Kontekst planowania: lista zakupów z planu (odczyt z pozycjami, dni, porcje, odhaczanie,
 * udostępnianie, słuchanie zmian do SSE). Wejścia mają `profileId` profilu, który działa.
 */
export function createShopping(
  repositories: Pick<
    Repositories,
    "shoppingLists" | "profiles" | "dayPlans" | "recipes" | "products"
  >,
  clock: Clock,
  events: ShoppingListEvents,
) {
  const deps = { ...repositories, clock, events };
  return {
    get: new GetShoppingLists(deps),
    create: new CreateShoppingList(deps),
    changeDays: new ChangeShoppingDays(deps),
    setServings: new SetShoppingServings(deps),
    resetServings: new ResetShoppingServings(deps),
    setChecked: new SetShoppingChecked(deps),
    clearChecked: new ClearShoppingChecked(deps),
    share: new ShareShoppingList(deps),
    delete: new DeleteShoppingList(deps),
    watch: new WatchShoppingLists(deps),
  };
}
