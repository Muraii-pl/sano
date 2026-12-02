import type { Repositories } from "../repositories";
import type { Clock } from "./clock";
import { CreateProfile, GetProfile, ListProfiles, UpdateProfile } from "./profiles";
import {
  ChangeMealServings,
  ChangeMealState,
  ChooseMealRecipe,
  GetDayPlan,
  GetWeek,
  ResolveDay,
} from "./day-plan";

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
 * Kontekst planowania: plan wybranego dnia, tydzień do paska dni, wybór przepisu, porcje i stan
 * posiłku (Zjedzony / Pominięty).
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
) {
  const deps = { profiles, dayPlans, clock };
  return {
    resolve: new ResolveDay(clock),
    get: new GetDayPlan(deps, recipes, recipeGroups, products),
    week: new GetWeek(deps, recipes, products),
    chooseRecipe: new ChooseMealRecipe(deps, recipes),
    changeServings: new ChangeMealServings(deps),
    changeState: new ChangeMealState(deps),
  };
}
