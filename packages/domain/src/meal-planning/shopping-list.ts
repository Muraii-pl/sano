import { invariant } from "../shared/domain-error";
import type { ProductId, ProfileId, RecipeId, ShoppingListId } from "../shared/ids";
import { addDays, isPlanDate, weekOf } from "./calendar";
import { MAX_MEALS_PER_DAY } from "./profile";

/** Najwięcej dni na liście zakupów (opcja „14 dni”; decyzja 2026-12-14). */
export const SHOPPING_LIST_MAX_DAYS = 14;

/**
 * Najwięcej porcji jednego przepisu na liście. Domyślnie przepis ma tyle porcji, ile ma posiłków
 * w dniach listy, a tych może być nawet 14 dni × 8 posiłków; ręcznie można ustawić najwyżej tyle.
 */
export const SHOPPING_LIST_MAX_SERVINGS = SHOPPING_LIST_MAX_DAYS * MAX_MEALS_PER_DAY;

/** Jak użytkownik wybiera dni listy: ten tydzień, 14 dni od wybranego dnia albo pojedyncze dni. */
export const SHOPPING_DAYS_OPTIONS = ["WEEK", "FORTNIGHT", "CHOSEN"] as const;
export type ShoppingDaysOption = (typeof SHOPPING_DAYS_OPTIONS)[number];

/**
 * Dni, z których można wybrać pojedyncze dni („Wybrane dni”): ten i następny tydzień wybranego
 * dnia, czyli 14 dni od poniedziałku.
 */
export function choosableShoppingDays(selected: string): string[] {
  const monday = weekOf(selected)[0]!;
  return Array.from({ length: SHOPPING_LIST_MAX_DAYS }, (_, i) => addDays(monday, i));
}

/**
 * Dni listy dla wybranej opcji. `selected` to dzień wybrany w planie (zwykle dziś).
 * „Ten tydzień”: pon–nd tygodnia `selected`. „14 dni”: od `selected` przez 14 kolejnych dni.
 * „Wybrane dni”: `chosen`, tylko spośród `choosableShoppingDays(selected)`.
 */
export function shoppingDays(
  option: ShoppingDaysOption,
  selected: string,
  chosen: readonly string[] = [],
): string[] {
  invariant(SHOPPING_DAYS_OPTIONS.includes(option), `Nieznana opcja dni: ${option}`);
  if (option === "WEEK") return weekOf(selected);
  if (option === "FORTNIGHT") {
    return Array.from({ length: SHOPPING_LIST_MAX_DAYS }, (_, i) => addDays(selected, i));
  }
  const choosable = new Set(choosableShoppingDays(selected));
  invariant(chosen.length > 0, "Wybierz co najmniej jeden dzień");
  for (const date of chosen) {
    invariant(choosable.has(date), `Dnia ${date} nie można wybrać: tylko ten i następny tydzień`);
  }
  return [...new Set(chosen)].sort();
}

/**
 * Dostęp profilu do listy: właściciel (wszystko), osoba z udostępnieniem (odhaczanie i porcje)
 * albo brak. Profil to dziś osoba bez logowania (ADR 005); po dodaniu logowania zmieni się tylko
 * to, skąd aplikacja bierze profil, który działa.
 */
export type ShoppingListAccess = "OWNER" | "SHARED" | "NONE";

export interface ShoppingListProps {
  readonly id: ShoppingListId;
  /** Właściciel: z jego planu liczy się lista. Jedna bieżąca lista na profil. */
  readonly ownerId: ProfileId;
  /** Dni listy RRRR-MM-DD (1–14, bez powtórzeń). */
  readonly dates: readonly string[];
  /**
   * Porcje zmienione ręcznie (0 = nie kupuję). Przepis bez wpisu ma tyle porcji, ile ma
   * zaplanowanych posiłków w dniach listy (1 porcja na posiłek).
   */
  readonly servings: ReadonlyMap<RecipeId, number>;
  /** Odhaczone produkty. */
  readonly checked: ReadonlySet<ProductId>;
  /** Profile, którym właściciel udostępnił listę (bez właściciela). */
  readonly sharedWith: ReadonlySet<ProfileId>;
  /** Znacznik zapisanej wersji (z bazy); brak = lista jeszcze niezapisana. */
  readonly version?: string;
}

/** Co zostaje na liście po zmianie dni: przepisy i produkty z nowych dni. */
export interface ShoppingListContentsKeys {
  readonly recipeIds: ReadonlySet<RecipeId>;
  readonly productIds: ReadonlySet<ProductId>;
}

/**
 * Agregat: lista zakupów profilu. Zapisuje tylko decyzje użytkownika (dni, porcje, odhaczenia,
 * udostępnienie); pozycje liczy `buildShoppingList` z planu przy każdym odczycie, więc zmiana
 * planu od razu zmienia listę. Niemutowalny: zmiany zwracają nowy obiekt. Każda zmiana podaje
 * profil, który działa (`actor`), a agregat sprawdza jego dostęp.
 */
export class ShoppingList {
  private constructor(private readonly props: ShoppingListProps) {}

  static create(props: ShoppingListProps): ShoppingList {
    return new ShoppingList({ ...props, dates: validDates(props.dates), ...validRest(props) });
  }

  /**
   * Odtworzenie z bazy: tylko to, bez czego lista nie ma sensu (daty kalendarza, porcje jako
   * liczby całkowite ≥ 0). Bez limitów, które mogą się zmienić (liczba dni, porcje).
   */
  static restore(props: ShoppingListProps): ShoppingList {
    for (const date of props.dates) invariant(isPlanDate(date), `Niepoprawna data listy: ${date}`);
    for (const [recipeId, servings] of props.servings) {
      invariant(
        Number.isInteger(servings) && servings >= 0,
        `Niepoprawne porcje przepisu ${recipeId} na liście: ${servings}`,
      );
    }
    return new ShoppingList({
      ...props,
      dates: [...new Set(props.dates)].sort(),
      sharedWith: withoutOwner(props.sharedWith, props.ownerId),
    });
  }

  /** Nowa lista właściciela na podane dni: bez ręcznych porcji, odhaczeń i udostępnień. */
  static start(id: ShoppingListId, ownerId: ProfileId, dates: readonly string[]): ShoppingList {
    return ShoppingList.create({
      id,
      ownerId,
      dates,
      servings: new Map(),
      checked: new Set(),
      sharedWith: new Set(),
    });
  }

  get id(): ShoppingListId {
    return this.props.id;
  }
  get ownerId(): ProfileId {
    return this.props.ownerId;
  }
  get dates(): readonly string[] {
    return this.props.dates;
  }
  get servings(): ReadonlyMap<RecipeId, number> {
    return this.props.servings;
  }
  get checked(): ReadonlySet<ProductId> {
    return this.props.checked;
  }
  get sharedWith(): ReadonlySet<ProfileId> {
    return this.props.sharedWith;
  }
  get version(): string | undefined {
    return this.props.version;
  }
  /** Czy lista jest już w bazie. */
  get isSaved(): boolean {
    return this.props.version !== undefined;
  }

  accessFor(actor: ProfileId): ShoppingListAccess {
    if (actor === this.props.ownerId) return "OWNER";
    return this.props.sharedWith.has(actor) ? "SHARED" : "NONE";
  }

  /**
   * Nowe dni (tylko właściciel). Ręczne porcje i odhaczenia zostają tam, gdzie przepis albo
   * produkt jest też na liście z nowych dni (`kept`, liczy wywołujący z planu); reszta znika,
   * żeby stara decyzja nie wróciła po cichu przy kolejnej zmianie dni.
   */
  changeDates(actor: ProfileId, dates: readonly string[], kept: ShoppingListContentsKeys) {
    this.require(actor, "OWNER", "Dni listy zmienia tylko jej właściciel");
    return this.with({
      dates,
      servings: new Map([...this.props.servings].filter(([id]) => kept.recipeIds.has(id))),
      checked: new Set([...this.props.checked].filter((id) => kept.productIds.has(id))),
    });
  }

  /** Porcje przepisu ustawione ręcznie (właściciel albo osoba z udostępnieniem). */
  setServings(actor: ProfileId, recipeId: RecipeId, servings: number): ShoppingList {
    this.require(actor, "SHARED", "Nie masz dostępu do tej listy zakupów");
    const next = new Map(this.props.servings);
    next.set(recipeId, servings);
    return this.with({ servings: next });
  }

  /** Powrót do porcji z planu (tyle porcji, ile posiłków). */
  resetServings(actor: ProfileId, recipeId: RecipeId): ShoppingList {
    this.require(actor, "SHARED", "Nie masz dostępu do tej listy zakupów");
    const next = new Map(this.props.servings);
    next.delete(recipeId);
    return this.with({ servings: next });
  }

  /** Odhaczenie albo odznaczenie produktu (wartość docelowa, więc ponowienie jest bezpieczne). */
  setChecked(actor: ProfileId, productId: ProductId, checked: boolean): ShoppingList {
    this.require(actor, "SHARED", "Nie masz dostępu do tej listy zakupów");
    const next = new Set(this.props.checked);
    if (checked) next.add(productId);
    else next.delete(productId);
    return this.with({ checked: next });
  }

  clearChecked(actor: ProfileId): ShoppingList {
    this.require(actor, "SHARED", "Nie masz dostępu do tej listy zakupów");
    return this.with({ checked: new Set() });
  }

  /** Komu udostępnić listę: pełny zbiór profili (tylko właściciel). */
  shareWith(actor: ProfileId, profileIds: ReadonlySet<ProfileId>): ShoppingList {
    this.require(actor, "OWNER", "Listę udostępnia tylko jej właściciel");
    return this.with({ sharedWith: profileIds });
  }

  /** Usunąć listę (także przez „Nowa lista”) może tylko właściciel. */
  assertCanDelete(actor: ProfileId): void {
    this.require(actor, "OWNER", "Listę usuwa tylko jej właściciel");
  }

  /** `SHARED` = właściciel albo osoba z udostępnieniem; `OWNER` = tylko właściciel. */
  private require(actor: ProfileId, level: "OWNER" | "SHARED", message: string): void {
    const access = this.accessFor(actor);
    invariant(access === "OWNER" || (level === "SHARED" && access === "SHARED"), message);
  }

  private with(change: Partial<ShoppingListProps>): ShoppingList {
    return ShoppingList.create({ ...this.props, ...change });
  }
}

function validDates(dates: readonly string[]): string[] {
  for (const date of dates) invariant(isPlanDate(date), `Niepoprawna data listy: ${date}`);
  const unique = [...new Set(dates)].sort();
  invariant(unique.length > 0, "Lista zakupów musi mieć co najmniej jeden dzień");
  invariant(
    unique.length <= SHOPPING_LIST_MAX_DAYS,
    `Lista zakupów może mieć najwyżej ${SHOPPING_LIST_MAX_DAYS} dni`,
  );
  return unique;
}

function validRest(props: ShoppingListProps): Pick<ShoppingListProps, "sharedWith"> {
  for (const servings of props.servings.values()) {
    invariant(
      Number.isInteger(servings) && servings >= 0 && servings <= SHOPPING_LIST_MAX_SERVINGS,
      `Liczba porcji na liście musi być liczbą całkowitą od 0 do ${SHOPPING_LIST_MAX_SERVINGS}, otrzymano: ${servings}`,
    );
  }
  invariant(!props.sharedWith.has(props.ownerId), "Nie można udostępnić listy jej właścicielowi");
  return { sharedWith: props.sharedWith };
}

function withoutOwner(profiles: ReadonlySet<ProfileId>, ownerId: ProfileId): Set<ProfileId> {
  return new Set([...profiles].filter((id) => id !== ownerId));
}
