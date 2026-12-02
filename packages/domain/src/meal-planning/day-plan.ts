import type { Recipe } from "../recipes/recipe";
import { invariant } from "../shared/domain-error";
import type { DayPlanId, MealSlotId, ProfileId, RecipeGroupId, RecipeId } from "../shared/ids";
import { Servings } from "../shared/servings";
import type { MealTime } from "./meal-time";
import { isCalendarDate } from "./calendar";
import { MAX_MEALS_PER_DAY, MIN_MEALS_PER_DAY, type Profile } from "./profile";

/**
 * Stan posiłku: zaplanowany, zjedzony albo pominięty. Przejścia w dowolną stronę (cofnięcie =
 * powrót do zaplanowanego, można też wprost zjedzony ↔ pominięty), reguły w `changeMealState`.
 */
export const MEAL_STATES = ["PLANNED", "EATEN", "SKIPPED"] as const;
export type MealState = (typeof MEAL_STATES)[number];

/**
 * Czy posiłki dnia można oznaczyć jako zjedzone: tylko dziś i wstecz (decyzja 2026-12-02).
 * Daty RRRR-MM-DD porównują się jak tekst. `today` to dziś w strefie aplikacji.
 */
export function canMarkEatenOn(date: string, today: string): boolean {
  invariant(isCalendarDate(date), `Niepoprawna data planu: ${date}`);
  invariant(isCalendarDate(today), `Niepoprawna data dzisiejsza: ${today}`);
  return date <= today;
}

/**
 * Posiłek w planie dnia. Nazwa, pora i grupa to kopia z szablonu profilu z dnia utworzenia planu,
 * więc zmiana szablonu nie przepisuje zapisanych dni. Grupa może zniknąć (usunięta ze słownika).
 */
export interface MealSlot {
  readonly id: MealSlotId;
  /** 1..N, kolejność w dniu. */
  readonly position: number;
  readonly name: string;
  readonly time: MealTime;
  readonly groupId?: RecipeGroupId;
  /** Brak = posiłek jeszcze bez przepisu („Wybierz przepis”). */
  readonly recipeId?: RecipeId;
  readonly servings: Servings;
  readonly state: MealState;
}

export interface DayPlanProps {
  readonly id: DayPlanId;
  readonly profileId: ProfileId;
  /** Data w formacie RRRR-MM-DD (dzień kalendarzowy w strefie aplikacji). */
  readonly date: string;
  readonly meals: readonly MealSlot[];
  /** Znacznik zapisanej wersji (z bazy); brak = plan jeszcze niezapisany (podgląd z szablonu). */
  readonly version?: string;
}

/** Agregat: plan posiłków profilu na jeden dzień. Niemutowalny: zmiany zwracają nowy obiekt. */
export class DayPlan {
  private constructor(private readonly props: DayPlanProps) {}

  static create(props: DayPlanProps): DayPlan {
    invariant(isCalendarDate(props.date), `Niepoprawna data planu: ${props.date}`);
    invariant(
      props.meals.length >= MIN_MEALS_PER_DAY && props.meals.length <= MAX_MEALS_PER_DAY,
      `Liczba posiłków musi być od ${MIN_MEALS_PER_DAY} do ${MAX_MEALS_PER_DAY}`,
    );
    const positions = props.meals.map((m) => m.position).sort((a, b) => a - b);
    invariant(
      positions.every((p, i) => p === i + 1),
      "Posiłki muszą mieć kolejne pozycje od 1",
    );
    for (const meal of props.meals) {
      invariant(MEAL_STATES.includes(meal.state), `Nieznany stan posiłku: ${meal.state}`);
      invariant(
        meal.state !== "EATEN" || meal.recipeId !== undefined,
        `Posiłek „${meal.name}” bez przepisu nie może być zjedzony`,
      );
    }
    return new DayPlan(props);
  }

  /**
   * Odtworzenie z bazy: tylko twarde sprawdzenia (znany stan), bez reguł liczby posiłków.
   * Zjedzony posiłek bez przepisu (przepis odpięty w bazie albo ręczny wpis) wraca jako
   * zaplanowany, bo inaczej każda zmiana dnia odbijałaby się od reguły z `create` (decyzja
   * 2026-12-02). Do bazy trafi to dopiero przy następnym zapisie dnia.
   */
  static restore(props: DayPlanProps): DayPlan {
    for (const meal of props.meals) {
      invariant(MEAL_STATES.includes(meal.state), `Nieznany stan posiłku: ${meal.state}`);
    }
    return new DayPlan({
      ...props,
      meals: props.meals.map((meal) =>
        meal.state === "EATEN" && meal.recipeId === undefined
          ? { ...meal, state: "PLANNED" }
          : meal,
      ),
    });
  }

  /**
   * Nowy dzień z szablonu profilu: posiłki puste (bez losowania przepisów, decyzja 2026-12-01),
   * 1 porcja, zaplanowane. Jeszcze niezapisany (`version` brak).
   */
  static fromTemplate(
    id: DayPlanId,
    profile: Profile,
    date: string,
    newMealId: () => MealSlotId,
  ): DayPlan {
    return DayPlan.create({
      id,
      profileId: profile.id,
      date,
      meals: profile.meals.map((meal, index) => ({
        id: newMealId(),
        position: index + 1,
        name: meal.name,
        time: meal.time,
        groupId: meal.groupId,
        servings: Servings.of(1),
        state: "PLANNED",
      })),
    });
  }

  get id(): DayPlanId {
    return this.props.id;
  }
  get profileId(): ProfileId {
    return this.props.profileId;
  }
  get date(): string {
    return this.props.date;
  }
  get version(): string | undefined {
    return this.props.version;
  }
  /** Czy plan jest już w bazie (inaczej to podgląd z szablonu). */
  get isSaved(): boolean {
    return this.props.version !== undefined;
  }
  get meals(): readonly MealSlot[] {
    return [...this.props.meals].sort((a, b) => a.position - b.position);
  }

  meal(position: number): MealSlot {
    const meal = this.props.meals.find((m) => m.position === position);
    invariant(meal !== undefined, `Nie ma posiłku ${position} w planie dnia`);
    return meal;
  }

  /**
   * Wybór (albo zmiana) przepisu posiłku. Tylko przepis z listy w aplikacji (opublikowany) i tylko
   * z grupy posiłku (bez przełączania grup, decyzja 2026-12-02). Archiwalny przepis, albo taki,
   * który później wypadł z grupy, może zostać w zapisanym dniu, ale nie da się go wybrać na nowo.
   * Posiłek bez grupy (usunięta ze słownika) nie przyjmie nowego przepisu. Porcje zostają.
   * Wybór przepisu dla pominiętego posiłku przywraca go do planu (posiłek jednak będzie);
   * zjedzony zostaje zjedzony (korekta tego, co faktycznie zjedzono).
   */
  chooseRecipe(position: number, recipe: Recipe): DayPlan {
    invariant(
      recipe.isListedInApp(),
      `Przepisu „${recipe.name}” nie można wybrać: nie jest opublikowany`,
    );
    return this.withMeal(position, (meal) => {
      invariant(
        meal.groupId !== undefined && recipe.groupIds.includes(meal.groupId),
        `Przepisu „${recipe.name}” nie można wybrać: nie należy do grupy posiłku „${meal.name}”`,
      );
      return {
        ...meal,
        recipeId: recipe.id,
        state: meal.state === "SKIPPED" ? "PLANNED" : meal.state,
      };
    });
  }

  /**
   * Stan posiłku (wartość docelowa, nie „przełącz”, więc ponowienie jest bezpieczne).
   * Zjedzony: tylko z przepisem i tylko dziś albo wstecz (`today` w strefie aplikacji).
   * Pominięty i zaplanowany (cofnięcie): zawsze, także bez przepisu i w przyszłości.
   */
  changeMealState(position: number, state: MealState, today: string): DayPlan {
    invariant(MEAL_STATES.includes(state), `Nieznany stan posiłku: ${state}`);
    if (state === "EATEN") {
      invariant(
        canMarkEatenOn(this.props.date, today),
        "Posiłek z przyszłego dnia nie może być jeszcze zjedzony",
      );
    }
    return this.withMeal(position, (meal) => {
      invariant(
        state !== "EATEN" || meal.recipeId !== undefined,
        `Najpierw wybierz przepis, potem oznacz „${meal.name}” jako zjedzony`,
      );
      return { ...meal, state };
    });
  }

  changeServings(position: number, servings: Servings): DayPlan {
    return this.withMeal(position, (meal) => {
      invariant(meal.recipeId !== undefined, "Najpierw wybierz przepis, potem porcje");
      return { ...meal, servings };
    });
  }

  private withMeal(position: number, change: (meal: MealSlot) => MealSlot): DayPlan {
    this.meal(position); // niezmiennik: posiłek istnieje
    return DayPlan.create({
      ...this.props,
      meals: this.props.meals.map((m) => (m.position === position ? change(m) : m)),
    });
  }
}
