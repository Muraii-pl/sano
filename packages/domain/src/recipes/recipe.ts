import { invariant } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type {
  HouseholdMeasureId,
  IngredientSubstituteId,
  ProductId,
  RecipeGroupId,
  RecipeId,
  RecipeIngredientId,
} from "../shared/ids";
import type { Servings } from "../shared/servings";

/**
 * Zamiennik składnika: inny produkt z własną gramaturą dla bazowej liczby porcji.
 * Tylko informacyjny (podgląd w przepisie), użytkownik go nie wybiera i nie wpływa na makro.
 */
export interface IngredientSubstitute {
  readonly id: IngredientSubstituteId;
  readonly productId: ProductId;
  readonly grams: Grams;
  /** Miara domowa produktu zamiennika do wyświetlania. */
  readonly measureId?: HouseholdMeasureId;
}

/** Składnik przepisu, gramatura podana dla bazowej liczby porcji przepisu. */
export interface RecipeIngredient {
  readonly id: RecipeIngredientId;
  readonly productId: ProductId;
  readonly grams: Grams;
  /** Miara domowa do wyświetlania (np. „sztuka”). Gramy pozostają źródłem prawdy. */
  readonly measureId?: HouseholdMeasureId;
  readonly substitutes: readonly IngredientSubstitute[];
}

export interface RecipeProps {
  readonly id: RecipeId;
  readonly name: string;
  /** Co najmniej jedna grupa (etykiety, bez kolejności). */
  readonly groupIds: readonly RecipeGroupId[];
  readonly imageUrl?: string;
  readonly prepTimeMinutes: number;
  readonly totalTimeMinutes: number;
  readonly baseServings: Servings;
  readonly ingredients: readonly RecipeIngredient[];
  readonly steps: readonly string[];
  readonly tips: readonly string[];
}

/** Agregat: przepis wraz ze składnikami i ich zamiennikami. */
export class Recipe {
  private constructor(private readonly props: RecipeProps) {}

  static create(props: RecipeProps): Recipe {
    invariant(props.name.trim().length > 0, "Nazwa przepisu nie może być pusta");
    invariant(props.groupIds.length > 0, "Przepis musi należeć do co najmniej jednej grupy");
    invariant(
      new Set(props.groupIds).size === props.groupIds.length,
      "Ta sama grupa nie może być przypisana dwa razy",
    );
    invariant(props.prepTimeMinutes >= 0, "Czas przygotowania nie może być ujemny");
    invariant(
      props.totalTimeMinutes >= props.prepTimeMinutes,
      "Czas łączny nie może być krótszy niż czas przygotowania",
    );
    const productIds = props.ingredients.map((i) => i.productId);
    invariant(
      new Set(productIds).size === productIds.length,
      "Ten sam produkt nie może wystąpić w przepisie dwa razy",
    );
    for (const ingredient of props.ingredients) {
      invariant(
        ingredient.substitutes.every((s) => s.productId !== ingredient.productId),
        "Składnik nie może być zamiennikiem samego siebie",
      );
    }
    return new Recipe(props);
  }

  /**
   * Odtworzenie z bazy bez niezmienników (jak `Product.restore`): przepis łamiący regułę
   * (np. bez grupy po ręcznym wpisie) nie może wyłączyć listy w web. Pełne reguły przy zapisie.
   */
  static restore(props: RecipeProps): Recipe {
    return new Recipe(props);
  }

  get id(): RecipeId {
    return this.props.id;
  }
  get name(): string {
    return this.props.name;
  }
  get groupIds(): readonly RecipeGroupId[] {
    return this.props.groupIds;
  }
  get imageUrl(): string | undefined {
    return this.props.imageUrl;
  }
  get prepTimeMinutes(): number {
    return this.props.prepTimeMinutes;
  }
  get totalTimeMinutes(): number {
    return this.props.totalTimeMinutes;
  }
  get baseServings(): Servings {
    return this.props.baseServings;
  }
  get ingredients(): readonly RecipeIngredient[] {
    return this.props.ingredients;
  }
  get steps(): readonly string[] {
    return this.props.steps;
  }
  get tips(): readonly string[] {
    return this.props.tips;
  }

  /** Wszystkie produkty potrzebne do wyświetlenia przepisu (składniki i zamienniki). */
  referencedProductIds(): ProductId[] {
    return [
      ...new Set(
        this.props.ingredients.flatMap((i) => [
          i.productId,
          ...i.substitutes.map((s) => s.productId),
        ]),
      ),
    ];
  }
}
