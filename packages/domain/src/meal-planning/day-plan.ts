import { invariant } from "../shared/domain-error";
import type { DayPlanId, IngredientSubstituteId, MealSlotId, RecipeId, RecipeIngredientId } from "../shared/ids";
import type { Servings } from "../shared/servings";

export const MIN_MEALS_PER_DAY = 1;
export const MAX_MEALS_PER_DAY = 8;

/** Posiłek w planie dnia: pozycja (Posiłek 1..N), wybrany przepis, porcje i zamienniki. */
export interface MealSlot {
  readonly id: MealSlotId;
  readonly position: number;
  readonly recipeId?: RecipeId;
  readonly servings: Servings;
  readonly substitutes: ReadonlyMap<RecipeIngredientId, IngredientSubstituteId>;
}

export interface DayPlanProps {
  readonly id: DayPlanId;
  /** Data w formacie RRRR-MM-DD. */
  readonly date: string;
  readonly meals: readonly MealSlot[];
}

/** Agregat: plan posiłków na jeden dzień. MVP bez użytkowników, jeden plan na datę. */
export class DayPlan {
  private constructor(private readonly props: DayPlanProps) {}

  static create(props: DayPlanProps): DayPlan {
    invariant(/^\d{4}-\d{2}-\d{2}$/.test(props.date), `Niepoprawna data planu: ${props.date}`);
    invariant(
      props.meals.length >= MIN_MEALS_PER_DAY && props.meals.length <= MAX_MEALS_PER_DAY,
      `Liczba posiłków musi być od ${MIN_MEALS_PER_DAY} do ${MAX_MEALS_PER_DAY}`,
    );
    const positions = props.meals.map((m) => m.position).sort((a, b) => a - b);
    invariant(
      positions.every((p, i) => p === i + 1),
      "Posiłki muszą mieć kolejne pozycje od 1",
    );
    return new DayPlan(props);
  }

  get id(): DayPlanId {
    return this.props.id;
  }
  get date(): string {
    return this.props.date;
  }
  get meals(): readonly MealSlot[] {
    return [...this.props.meals].sort((a, b) => a.position - b.position);
  }
}
