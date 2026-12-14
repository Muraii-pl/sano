import { randomUUID } from "node:crypto";
import {
  DayPlan,
  MAX_MEALS_PER_DAY,
  MEAL_STATES,
  compareWithKcalGoal,
  scaleRecipe,
  summarizeDay,
  addDays,
  canMarkEatenOn,
  isPlanDate,
  weekOf,
  type DayPlanId,
  type DayPlanRepository,
  type MealSlotId,
  type ProductRepository,
  type Profile,
  type ProfileId,
  type ProfileRepository,
  type Recipe,
  type RecipeGroupRepository,
  type RecipeId,
  type RecipeRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../errors";
import { publishAfterSave, type ShoppingListEvents } from "../shopping-list-events";
import { loadProductsFor } from "../recipes/product-lookup";
import type { Clock } from "./clock";
import type { DayPlanDto, WeekDto } from "./dto";
import { profileIdInput } from "./profile-input";

/**
 * Plan wybranego dnia profilu (dzień wybiera użytkownik z tygodnia albo kalendarza; „dziś” to
 * tylko wartość domyślna). Odczyt niczego nie zapisuje: bez zapisanego dnia zwraca podgląd
 * z szablonu. Pierwsza zmiana zapisuje dzień z szablonu.
 */

interface PlanDeps {
  readonly profiles: ProfileRepository;
  readonly dayPlans: DayPlanRepository;
  readonly clock: Clock;
  /** Zmiana planu zmienia listę zakupów właściciela: sygnał do odświeżenia na żywo. */
  readonly events: ShoppingListEvents;
}

export async function loadProfile(profiles: ProfileRepository, id: ProfileId): Promise<Profile> {
  const profile = await profiles.findById(id);
  if (!profile) throw new NotFoundError("Profil", id);
  return profile;
}

/** Zapisany plan dnia albo (niezapisany) dzień z szablonu profilu. */
async function loadDay(deps: PlanDeps, profile: Profile, date: string): Promise<DayPlan> {
  return (
    (await deps.dayPlans.findByProfileAndDate(profile.id, date)) ??
    DayPlan.fromTemplate(randomUUID() as DayPlanId, profile, date, () => randomUUID() as MealSlotId)
  );
}

/** Przepisy (bez usuniętych) i produkty potrzebne do makro podanych planów. */
export async function loadRecipesFor(
  plans: readonly DayPlan[],
  recipesRepo: RecipeRepository,
  productsRepo: ProductRepository,
) {
  const ids = [
    ...new Set(plans.flatMap((p) => p.meals.flatMap((m) => (m.recipeId ? [m.recipeId] : [])))),
  ];
  // Jeden odczyt na cały tydzień, bez filtra statusu: przepis zarchiwizowany po wyborze nadal
  // liczy się w planie. Usunąć można tylko szkic, a szkicu nie da się wybrać w web, więc brak
  // przepisu w wyniku to tylko ręczna zmiana w bazie; posiłek wraca wtedy do „Wybierz przepis”.
  const recipes = new Map<RecipeId, Recipe>(
    (await recipesRepo.findByIds(ids)).map((r) => [r.id, r] as const),
  );
  const products = await loadProductsFor([...recipes.values()], productsRepo);
  return { recipes, products };
}

/** Dzień planu: data kalendarza w zakresie dat planu (domena: `isPlanDate`). */
export const planDate = z.iso.date().refine(isPlanDate, "Data poza zakresem planu");

/**
 * Co było na ekranie: profil, dzień i wersja szablonu. Zmiana dotyczy dnia z ekranu (nie „dziś”
 * z zegara), a niezapisany dzień musi powstać z tego samego szablonu, który był wyświetlony.
 */
const planContextInput = profileIdInput.extend({
  date: planDate,
  profileVersion: z.iso.datetime(),
});

/**
 * Zmiana planu dnia. Konflikt zapisu (druga karta zapisała dzień między odczytem a zapisem)
 * ponawiamy raz na świeżym stanie: zmiany są bezwzględne (np. „3 porcje”), więc powtórzenie jest
 * bezpieczne. Drugi konflikt idzie do użytkownika („odśwież”).
 */
async function changeDay(
  deps: PlanDeps,
  expected: z.output<typeof planContextInput>,
  change: (plan: DayPlan) => DayPlan,
): Promise<void> {
  const profile = await loadProfile(deps.profiles, expected.profileId as ProfileId);
  for (let attempt = 1; ; attempt++) {
    const plan = await loadDay(deps, profile, expected.date);
    // Niezapisany dzień powstaje z bieżącego szablonu: jeśli zmienił się od wyświetlenia,
    // „posiłek N” na ekranie może być już innym posiłkiem.
    if (!plan.isSaved && profile.version !== expected.profileVersion) {
      throw new ConflictError("Posiłki w profilu zmieniły się w międzyczasie. Odśwież stronę.");
    }
    try {
      await deps.dayPlans.save(change(plan));
    } catch (error) {
      if (attempt === 1 && error instanceof ConflictError) continue;
      throw error;
    }
    // Po udanym zapisie, poza ponowieniami: lista zakupów profilu liczy się z jego planu.
    await publishAfterSave(deps.events, [profile.id]);
    return;
  }
}

export const dayInput = profileIdInput.extend({ date: planDate });
export type DayInput = z.input<typeof dayInput>;

/** Use case: plan wybranego dnia z makro posiłków, sumami dnia i porównaniem z celem. */
export class GetDayPlan {
  constructor(
    private readonly deps: PlanDeps,
    private readonly recipes: RecipeRepository,
    private readonly groups: RecipeGroupRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: DayInput): Promise<DayPlanDto> {
    const input = dayInput.parse(rawInput);
    const profile = await loadProfile(this.deps.profiles, input.profileId as ProfileId);
    const plan = await loadDay(this.deps, profile, input.date);
    const [{ recipes, products }, groups] = await Promise.all([
      loadRecipesFor([plan], this.recipes, this.products),
      this.groups.findAll(),
    ]);
    const summary = summarizeDay(plan, recipes, products);
    const today = this.deps.clock.today();
    const groupNames = new Map<string, string>(groups.map((g) => [g.id, g.name]));
    return {
      date: plan.date,
      today: plan.date === today,
      canMarkEaten: canMarkEatenOn(plan.date, today),
      saved: plan.isSaved,
      profileVersion: profile.version!, // profil z bazy zawsze ma wersję
      profileName: profile.name,
      dailyKcalGoal: profile.dailyKcalGoal,
      meals: plan.meals.map((meal) => {
        const recipe = meal.recipeId ? recipes.get(meal.recipeId) : undefined;
        const nutrition = summary.meals.get(meal.position);
        return {
          position: meal.position,
          name: meal.name,
          time: meal.time.values(),
          groupId: meal.groupId,
          groupName: meal.groupId ? groupNames.get(meal.groupId) : undefined,
          state: meal.state,
          recipe: recipe && {
            id: recipe.id,
            name: recipe.name,
            imageUrl: recipe.imageUrl,
            listed: recipe.isListedInApp(),
            nutritionPerServing: {
              ...scaleRecipe(recipe, recipe.baseServings, products).nutritionPerServing,
            },
          },
          nutrition: nutrition && { ...nutrition },
        };
      }),
      planned: { ...summary.planned },
      eaten: { ...summary.eaten },
      plannedVsGoal: compareWithKcalGoal(summary.planned.kcal, profile.dailyKcalGoal),
      eatenVsGoal: compareWithKcalGoal(summary.eaten.kcal, profile.dailyKcalGoal),
    };
  }
}

export const weekInput = profileIdInput.extend({
  /** Dzień, wokół którego tydzień (brak = dziś w strefie aplikacji). */
  date: planDate.optional(),
});
export type WeekInput = z.input<typeof weekInput>;

/**
 * Use case: tydzień pon–nd z wybranym dniem, do paska dni: zaplanowane kcal każdego dnia
 * i czy ma choć jeden przepis (planowanie posiłków na cały tydzień).
 */
export class GetWeek {
  constructor(
    private readonly deps: PlanDeps,
    private readonly recipes: RecipeRepository,
    private readonly products: ProductRepository,
  ) {}

  async execute(rawInput: WeekInput): Promise<WeekDto> {
    const input = weekInput.parse(rawInput);
    const profile = await loadProfile(this.deps.profiles, input.profileId as ProfileId);
    const today = this.deps.clock.today();
    const selected = input.date ?? today;
    const dates = weekOf(selected);
    const plans = await this.deps.dayPlans.findInRange(profile.id, dates[0]!, dates[6]!);
    const { recipes, products } = await loadRecipesFor(plans, this.recipes, this.products);
    const byDate = new Map(plans.map((p) => [p.date, p]));
    return {
      today,
      selected,
      previousWeek: addDays(selected, -7),
      nextWeek: addDays(selected, 7),
      days: dates.map((date) => {
        const plan = byDate.get(date);
        const summary = plan ? summarizeDay(plan, recipes, products) : undefined;
        return {
          date,
          hasRecipes: summary !== undefined && summary.meals.size > 0,
          plannedKcal: summary?.planned.kcal ?? 0,
        };
      }),
    };
  }
}

export const resolveDayInput = z.object({
  /** Dzień zapamiętany przez aplikację (np. w ciasteczku), dowolny tekst. */
  date: z.string().optional(),
  /** Kiedy użytkownik go wybrał (RRRR-MM-DD), dowolny tekst. */
  chosenOn: z.string().optional(),
});
export type ResolveDayInput = z.input<typeof resolveDayInput>;

/**
 * Use case: dzień do pokazania. Wybór użytkownika obowiązuje tylko w dniu, w którym go dokonał:
 * następnego dnia aplikacja otwiera się na „dziś” (na telefonie i w PWA ciasteczko sesyjne żyje
 * tygodniami). Zła lub spoza zakresu data, brak wyboru: dziś. Aplikacja nie waliduje dat sama.
 */
export class ResolveDay {
  constructor(private readonly clock: Clock) {}

  execute(rawInput: ResolveDayInput = {}): { date: string; today: string } {
    const today = this.clock.today();
    const input = resolveDayInput.parse(rawInput);
    const candidate = planDate.safeParse(input.date);
    const chosenToday = input.chosenOn === today;
    return { date: candidate.success && chosenToday ? candidate.data : today, today };
  }
}

const position = z.coerce.number().int().min(1).max(MAX_MEALS_PER_DAY);

export const chooseMealRecipeInput = planContextInput.extend({ position, recipeId: z.uuid() });
export type ChooseMealRecipeInput = z.input<typeof chooseMealRecipeInput>;

/**
 * Use case: wybór (zmiana) przepisu posiłku. Domena dopuszcza tylko przepis opublikowany z grupy
 * posiłku.
 */
export class ChooseMealRecipe {
  constructor(
    private readonly deps: PlanDeps,
    private readonly recipes: RecipeRepository,
  ) {}

  async execute(rawInput: ChooseMealRecipeInput): Promise<void> {
    const input = chooseMealRecipeInput.parse(rawInput);
    const recipe = await this.recipes.findById(input.recipeId as RecipeId);
    if (!recipe) throw new NotFoundError("Przepis", input.recipeId);
    await changeDay(this.deps, input, (plan) => plan.chooseRecipe(input.position, recipe));
  }
}

const mealState = z.string().pipe(z.enum(MEAL_STATES));

export const changeMealStateInput = planContextInput.extend({
  position,
  /** Stan docelowy. */
  state: mealState,
  /** Stan widoczny na ekranie przy kliknięciu (przełącznik liczy z niego stan docelowy). */
  from: mealState,
});
export type ChangeMealStateInput = z.input<typeof changeMealStateInput>;

/**
 * Use case: stan posiłku (Zjedzony / Pominięty / cofnięcie do zaplanowanego). Przycisk wysyła
 * stan docelowy (dwuklik niczego nie psuje) i stan z ekranu: jeśli w bazie jest już inny (druga
 * karta), zmiana nie przechodzi („odśwież”), bo stan docelowy liczony z nieaktualnego ekranu
 * mógłby po cichu cofnąć cudzą zmianę. Stan docelowy równy obecnemu przechodzi (ponowienie).
 * „Dziś” z zegara w chwili zapisu: reguła „zjedzony tylko dziś i wstecz” jest w domenie.
 */
export class ChangeMealState {
  constructor(private readonly deps: PlanDeps) {}

  async execute(rawInput: ChangeMealStateInput): Promise<void> {
    const input = changeMealStateInput.parse(rawInput);
    await changeDay(this.deps, input, (plan) => {
      const current = plan.meal(input.position).state;
      if (current !== input.from && current !== input.state) {
        throw new ConflictError("Stan posiłku zmienił się w innej karcie. Odśwież stronę.");
      }
      return plan.changeMealState(input.position, input.state, this.deps.clock.today());
    });
  }
}
