import type {
  DayPlanRepository,
  MeasureUnitRepository,
  ProfileRepository,
  ProductRepository,
  RecipeGroupRepository,
  RecipeRepository,
  SettingsRepository,
  ShoppingListRepository,
} from "@sano/domain";

/**
 * Wszystkie porty repozytoriów (interfejsy z domeny). Moduły kontekstów biorą z nich tylko to,
 * czego potrzebują (`Pick<Repositories, ...>`), więc zależności są jawne i nie znają Prisma.
 */
export interface Repositories {
  readonly products: ProductRepository;
  readonly measureUnits: MeasureUnitRepository;
  readonly recipes: RecipeRepository;
  readonly recipeGroups: RecipeGroupRepository;
  readonly settings: SettingsRepository;
  readonly profiles: ProfileRepository;
  readonly dayPlans: DayPlanRepository;
  readonly shoppingLists: ShoppingListRepository;
}
