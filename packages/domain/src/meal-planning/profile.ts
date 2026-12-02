import { invariant } from "../shared/domain-error";
import type { ProfileId, RecipeGroupId } from "../shared/ids";
import type { MealTime } from "./meal-time";

export const PROFILE_NAME_MAX_LENGTH = 40;
export const MEAL_NAME_MAX_LENGTH = 40;
export const MIN_DAILY_KCAL_GOAL = 800;
export const MAX_DAILY_KCAL_GOAL = 6000;
export const MIN_MEALS_PER_DAY = 1;
export const MAX_MEALS_PER_DAY = 8;

/** Posiłek w szablonie dnia profilu. Kolejność posiłków to kolejność w tablicy. */
export interface TemplateMeal {
  /** Np. „Śniadanie”. */
  readonly name: string;
  readonly time: MealTime;
  /** Grupa, od której startuje wybór przepisu (wymagana, decyzja 2026-12-01). */
  readonly groupId: RecipeGroupId;
}

/** Pola, które użytkownik ustawia na ekranie profilu. */
export interface ProfileDetails {
  readonly name: string;
  readonly dailyKcalGoal: number;
  readonly meals: readonly TemplateMeal[];
}

export interface ProfileProps extends ProfileDetails {
  readonly id: ProfileId;
  /** Znacznik zapisanej wersji (z bazy) do kontroli równoległych zapisów; brak = niezapisany. */
  readonly version?: string;
}

/**
 * Profil: osoba planująca posiłki, bez logowania (ADR 005). Ma dzienny cel kcal i szablon
 * posiłków, z którego powstaje każdy nowy dzień (`DayPlan.fromTemplate`).
 */
export class Profile {
  private constructor(private readonly props: ProfileProps) {}

  static create(props: ProfileProps): Profile {
    return new Profile({ ...validDetails(props), id: props.id, version: props.version });
  }

  /** Odtworzenie z bazy bez reguł formularza (jak `Recipe.restore`): zaostrzenie reguły nie wyłącza web. */
  static restore(props: ProfileProps): Profile {
    return new Profile(props);
  }

  get id(): ProfileId {
    return this.props.id;
  }
  get version(): string | undefined {
    return this.props.version;
  }
  get name(): string {
    return this.props.name;
  }
  get dailyKcalGoal(): number {
    return this.props.dailyKcalGoal;
  }
  get meals(): readonly TemplateMeal[] {
    return this.props.meals;
  }

  update(details: ProfileDetails): Profile {
    return Profile.create({ ...details, id: this.id, version: this.version });
  }
}

function validDetails(details: ProfileDetails): ProfileDetails {
  const name = details.name.trim();
  invariant(name.length > 0, "Nazwa profilu nie może być pusta");
  invariant(
    name.length <= PROFILE_NAME_MAX_LENGTH,
    `Nazwa profilu może mieć najwyżej ${PROFILE_NAME_MAX_LENGTH} znaków`,
  );
  invariant(
    Number.isInteger(details.dailyKcalGoal) &&
      details.dailyKcalGoal >= MIN_DAILY_KCAL_GOAL &&
      details.dailyKcalGoal <= MAX_DAILY_KCAL_GOAL,
    `Cel kcal: liczba całkowita od ${MIN_DAILY_KCAL_GOAL} do ${MAX_DAILY_KCAL_GOAL}`,
  );
  invariant(
    details.meals.length >= MIN_MEALS_PER_DAY && details.meals.length <= MAX_MEALS_PER_DAY,
    `Liczba posiłków musi być od ${MIN_MEALS_PER_DAY} do ${MAX_MEALS_PER_DAY}`,
  );
  const meals = details.meals.map((meal, index) => {
    const mealName = meal.name.trim();
    invariant(mealName.length > 0, `Posiłek ${index + 1}: podaj nazwę`);
    invariant(
      mealName.length <= MEAL_NAME_MAX_LENGTH,
      `Posiłek ${index + 1}: nazwa najwyżej ${MEAL_NAME_MAX_LENGTH} znaków`,
    );
    invariant(meal.groupId.length > 0, `Posiłek ${index + 1}: wybierz grupę przepisów`);
    return { ...meal, name: mealName };
  });
  return { name, dailyKcalGoal: details.dailyKcalGoal, meals };
}
