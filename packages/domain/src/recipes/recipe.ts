import { invariant } from "../shared/domain-error";
import type { Grams } from "../shared/grams";
import type {
  HouseholdMeasureId,
  IngredientSubstituteId,
  ProductId,
  RecipeGroupId,
  RecipeId,
  RecipeIngredientId,
  RecipeSectionId,
} from "../shared/ids";
import type { Servings } from "../shared/servings";
import { validImageUrl } from "./recipe-image";
import { MAIN_PART_NAME, checkStepReferences } from "./recipe-step";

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

/**
 * Składnik przepisu, gramatura podana dla bazowej liczby porcji przepisu.
 * Kolejność składników w przepisie to kolejność w tablicy.
 */
export interface RecipeIngredient {
  readonly id: RecipeIngredientId;
  readonly productId: ProductId;
  readonly grams: Grams;
  /** Miara domowa do wyświetlania (np. „sztuka”). Gramy pozostają źródłem prawdy. */
  readonly measureId?: HouseholdMeasureId;
  readonly substitutes: readonly IngredientSubstitute[];
}

/**
 * Dodatkowa część przepisu z nazwą wpisaną przez admina (np. „Sos czosnkowy”, „Dip”, „Marynata”):
 * własne składniki i kroki. Gramatury jak w części głównej: dla bazowej liczby porcji przepisu,
 * więc porcje przeliczają sekcje tą samą proporcją. Makro sekcji wchodzi do makro przepisu.
 */
export interface RecipeSection {
  readonly id: RecipeSectionId;
  /** Niepusta, unikalna w przepisie bez rozróżniania wielkości liter; bez limitu długości (zaufanie do admina). */
  readonly name: string;
  readonly ingredients: readonly RecipeIngredient[];
  /** Kroki sekcji, opcjonalne (także w opublikowanym przepisie). */
  readonly steps: readonly string[];
}

/**
 * Cykl życia przepisu, tylko do przodu: szkic → opublikowany → archiwalny.
 * - Szkic: edytowalny, może być niepełny, niewidoczny w aplikacji, jedyny, który można usunąć.
 * - Opublikowany: widoczny w aplikacji, nadal edytowalny (poprawki treści), ale musi pozostać pełny.
 * - Archiwalny: tylko do odczytu, nie ma go na listach, ale otwiera się pod bezpośrednim adresem
 *   (stare plany dni). Bez powrotu.
 */
export const RECIPE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type RecipeStatus = (typeof RECIPE_STATUSES)[number];

/** Jedyny status widoczny na listach w aplikacji (lista, „Zmień przepis”). */
export const LISTED_RECIPE_STATUS: RecipeStatus = "PUBLISHED";

export const RECIPE_NAME_MAX_LENGTH = 100;
/** Najdłuższy krok albo wskazówka (znaki). */
export const RECIPE_LINE_MAX_LENGTH = 1000;
/** Najdłuższy czas przygotowania i łączny: doba w minutach. */
export const MAX_RECIPE_MINUTES = 24 * 60;

/** Pola, które admin ustawia w formularzu (bez id i statusu). */
export interface RecipeDetails {
  readonly name: string;
  /** Co najmniej jedna grupa (etykiety, bez kolejności). */
  readonly groupIds: readonly RecipeGroupId[];
  readonly prepTimeMinutes: number;
  readonly totalTimeMinutes: number;
  readonly baseServings: Servings;
  /** Składniki części głównej (bez sekcji). */
  readonly ingredients: readonly RecipeIngredient[];
  /**
   * Kroki części głównej. Mogą zawierać odwołania do składników z ilością (znaczniki,
   * `recipe-step.ts`), do dowolnej części przepisu.
   */
  readonly steps: readonly string[];
  /** Dodatkowe części (sos, dip…), w kolejności ustawionej przez admina, po części głównej. */
  readonly sections: readonly RecipeSection[];
  /** Wskazówki wspólne dla całego przepisu. */
  readonly tips: readonly string[];
}

export interface RecipeProps extends RecipeDetails {
  readonly id: RecipeId;
  readonly status: RecipeStatus;
  /**
   * Adres pełnej wersji zdjęcia potrawy (np. `/zdjecia/<plik>.webp`); brak = przepis bez zdjęcia.
   * Nie jest polem formularza: zmienia je tylko `changeImage`, z osobnego formularza zdjęcia.
   */
  readonly imageUrl?: string;
  /**
   * Znacznik zapisanej wersji (z bazy) do kontroli równoległych zapisów: zapis przechodzi tylko,
   * jeśli w bazie nadal jest ta wersja. Nieprzezroczysty dla domeny; brak = przepis jeszcze niezapisany.
   */
  readonly version?: string;
}

/**
 * Agregat: przepis wraz ze składnikami (część główna i sekcje) i ich zamiennikami. Niemutowalny:
 * zmiany zwracają nowy obiekt.
 */
export class Recipe {
  private constructor(private readonly props: RecipeProps) {}

  /**
   * Przepis z pełnym sprawdzeniem niezmienników zapisu. Opublikowany musi spełniać też wymagania
   * publikacji (`publicationIssues`), żeby edycja nie zostawiła w aplikacji pustego przepisu.
   * Reguł zależnych od produktów (dostępność, miary) nie da się sprawdzić bez katalogu:
   * pilnuje ich `checkRecipeProducts`.
   */
  static create(props: RecipeProps): Recipe {
    invariant(RECIPE_STATUSES.includes(props.status), `Nieznany status: ${props.status}`);
    const recipe = new Recipe({
      ...validDetails(props),
      id: props.id,
      status: props.status,
      imageUrl: validImageUrl(props.imageUrl),
      version: props.version,
    });
    if (recipe.status === "PUBLISHED") recipe.assertPublishable();
    return recipe;
  }

  /**
   * Odtworzenie z bazy bez reguł zapisu (jak `Product.restore`): przepis łamiący regułę
   * (np. bez grupy po ręcznym wpisie) nie może wyłączyć listy w web. Pełne reguły przy zapisie.
   */
  static restore(props: RecipeProps): Recipe {
    invariant(RECIPE_STATUSES.includes(props.status), `Nieznany status: ${props.status}`);
    return new Recipe(props);
  }

  /** Nowy przepis zawsze zaczyna jako szkic. */
  static draft(id: RecipeId, details: RecipeDetails): Recipe {
    return Recipe.create({ ...details, id, status: "DRAFT" });
  }

  get id(): RecipeId {
    return this.props.id;
  }
  get status(): RecipeStatus {
    return this.props.status;
  }
  get version(): string | undefined {
    return this.props.version;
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
  /** Składniki części głównej. Wszystkie części: `allIngredients()`. */
  get ingredients(): readonly RecipeIngredient[] {
    return this.props.ingredients;
  }
  get sections(): readonly RecipeSection[] {
    return this.props.sections;
  }

  /** Składniki wszystkich części: główna, potem sekcje w kolejności. Z nich liczy się makro. */
  allIngredients(): readonly RecipeIngredient[] {
    return [...this.props.ingredients, ...this.props.sections.flatMap((s) => s.ingredients)];
  }
  get steps(): readonly string[] {
    return this.props.steps;
  }
  get tips(): readonly string[] {
    return this.props.tips;
  }

  /** Szkic i opublikowany: poprawki w treści są częste. Archiwalny tylko do odczytu. */
  isEditable(): boolean {
    return this.props.status !== "ARCHIVED";
  }

  /** Tylko szkic: opublikowany mógł trafić do planów dni, więc zamiast usuwania jest archiwizacja. */
  canBeDeleted(): boolean {
    return this.props.status === "DRAFT";
  }

  canBePublished(): boolean {
    return this.props.status === "DRAFT" && this.publicationIssues().length === 0;
  }

  canBeArchived(): boolean {
    return this.props.status === "PUBLISHED";
  }

  /** Czy przepis jest na listach w aplikacji (lista, „Zmień przepis”). */
  isListedInApp(): boolean {
    return this.props.status === LISTED_RECIPE_STATUS;
  }

  /** Czy ekran przepisu otwiera się pod bezpośrednim adresem (archiwalny: stare plany dni). */
  isViewableInApp(): boolean {
    return this.props.status !== "DRAFT";
  }

  /**
   * Czego brakuje do publikacji w samej treści (pusta lista = przepis jest pełny). Pełną listę,
   * razem z produktami, daje `recipePublicationIssues` (potrzebuje katalogu).
   */
  publicationIssues(): string[] {
    const issues: string[] = [];
    if (this.props.ingredients.length === 0) issues.push("Dodaj co najmniej jeden składnik");
    if (this.props.steps.length === 0) issues.push("Dodaj co najmniej jeden krok");
    for (const section of this.props.sections) {
      if (section.ingredients.length === 0) {
        issues.push(`Sekcja „${section.name}”: dodaj co najmniej jeden składnik`);
      }
    }
    return issues;
  }

  /** Zmiana pól formularza. Zdjęcie zostaje bez zmian (ma osobny formularz). */
  update(details: RecipeDetails): Recipe {
    invariant(this.isEditable(), `Nie można edytować przepisu „${this.name}”: jest zarchiwizowany`);
    return Recipe.create({
      ...details,
      id: this.id,
      status: this.status,
      imageUrl: this.props.imageUrl,
      version: this.props.version,
    });
  }

  /**
   * Nowe zdjęcie albo jego usunięcie (`undefined`). Jak `update`: tylko szkic i opublikowany.
   * Bez pełnych reguł zapisu (`create`), bo zdjęcie nie zmienia treści przepisu: opublikowany
   * przepis, który po zaostrzeniu reguł byłby niepełny, nadal może dostać zdjęcie.
   */
  changeImage(imageUrl: string | undefined): Recipe {
    this.assertImageChangeable();
    return new Recipe({ ...this.props, imageUrl: validImageUrl(imageUrl) });
  }

  /**
   * Reguła `changeImage` bez zmiany: use case sprawdza ją przed obróbką i zapisem plików, żeby
   * dla archiwalnego przepisu nie powstały pliki w magazynie.
   */
  assertImageChangeable(): void {
    invariant(
      this.isEditable(),
      `Nie można zmienić zdjęcia przepisu „${this.name}”: jest zarchiwizowany`,
    );
  }

  /**
   * Szkic → opublikowany z pełnymi regułami zapisu (`create`), bo szkic odczytany z bazy mógł nie
   * spełniać reguł zaostrzonych po jego zapisie. Produkty sprawdza `recipePublicationIssues`.
   */
  publish(): Recipe {
    invariant(this.props.status === "DRAFT", `Opublikować można tylko szkic („${this.name}”)`);
    return Recipe.create({ ...this.props, status: "PUBLISHED" });
  }

  archive(): Recipe {
    invariant(
      this.canBeArchived(),
      `Zarchiwizować można tylko opublikowany przepis („${this.name}”)`,
    );
    return new Recipe({ ...this.props, status: "ARCHIVED" });
  }

  /** Wszystkie produkty potrzebne do wyświetlenia przepisu (składniki i zamienniki). */
  referencedProductIds(): ProductId[] {
    return [
      ...new Set(
        this.allIngredients().flatMap((i) => [
          i.productId,
          ...i.substitutes.map((s) => s.productId),
        ]),
      ),
    ];
  }

  private assertPublishable(): void {
    const issues = this.publicationIssues();
    invariant(
      issues.length === 0,
      // Mała litera tylko na początku braku: nazwy (np. sekcji „Dip”) zostają bez zmian.
      `Przepis „${this.name}” nie jest gotowy do publikacji: ${issues.map(lowerFirst).join(", ")}`,
    );
  }
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLocaleLowerCase("pl") + text.slice(1);
}

/** Sprawdza niezmienniki pól formularza i zwraca je z przyciętymi tekstami. */
function validDetails(details: RecipeDetails): RecipeDetails {
  const name = details.name.trim();
  invariant(name.length > 0, "Nazwa przepisu nie może być pusta");
  invariant(
    name.length <= RECIPE_NAME_MAX_LENGTH,
    `Nazwa przepisu może mieć najwyżej ${RECIPE_NAME_MAX_LENGTH} znaków`,
  );
  invariant(details.groupIds.length > 0, "Przepis musi należeć do co najmniej jednej grupy");
  invariant(
    new Set(details.groupIds).size === details.groupIds.length,
    "Ta sama grupa nie może być przypisana dwa razy",
  );
  assertMinutes(details.prepTimeMinutes, "Czas przygotowania");
  assertMinutes(details.totalTimeMinutes, "Czas łączny");
  invariant(
    details.totalTimeMinutes >= details.prepTimeMinutes,
    "Czas łączny nie może być krótszy niż czas przygotowania",
  );
  // Id składników i zamienników unikalne w całym przepisie (zapis wstawia je do jednej tabeli).
  const ids: IngredientIds = { ingredients: new Set(), substitutes: new Set() };
  const valid: RecipeDetails = {
    ...details,
    name,
    ingredients: validIngredients(details.ingredients, "Składnik", ids),
    steps: nonEmptyLines(details.steps, (n) => `Krok ${n} nie może być pusty`),
    sections: validSections(details.sections, ids),
    tips: nonEmptyLines(details.tips, (n) => `Wskazówka ${n} nie może być pusta`),
  };
  // Odwołania w krokach także w szkicu: to spójność danych, nie kompletność przepisu.
  const [stepIssue] = checkStepReferences(valid);
  invariant(stepIssue === undefined, stepIssue?.message ?? "");
  return valid;
}

/**
 * Sekcje: nazwa niepusta i unikalna w przepisie (bez rozróżniania wielkości liter, „Sos” i „sos”
 * w jednym przepisie byłyby nieczytelne), unikalne id, składniki i kroki jak w części głównej.
 * Produkt najwyżej raz w danej części, ale może być i w głównej, i w sosie (np. oliwa).
 */
function validSections(sections: readonly RecipeSection[], ids: IngredientIds): RecipeSection[] {
  const names = new Set<string>();
  const sectionIds = new Set<RecipeSectionId>();
  return sections.map((section, index) => {
    const name = section.name.trim();
    invariant(name.length > 0, `Sekcja ${index + 1}: nazwa nie może być pusta`);
    const key = name.toLocaleLowerCase("pl");
    invariant(
      key !== MAIN_PART_NAME.toLocaleLowerCase("pl"),
      `Sekcja ${index + 1}: nazwa „${MAIN_PART_NAME}” oznacza część główną, wybierz inną`,
    );
    invariant(!names.has(key), `Sekcja „${name}” jest w przepisie dwa razy`);
    invariant(!sectionIds.has(section.id), `Sekcja ${index + 1}: powtórzony identyfikator`);
    names.add(key);
    sectionIds.add(section.id);
    return {
      ...section,
      name,
      ingredients: validIngredients(section.ingredients, `Sekcja „${name}”, składnik`, ids),
      steps: nonEmptyLines(section.steps, (n) => `Sekcja „${name}”, krok ${n} nie może być pusty`),
    };
  });
}

interface IngredientIds {
  readonly ingredients: Set<RecipeIngredientId>;
  readonly substitutes: Set<IngredientSubstituteId>;
}

function assertMinutes(value: number, label: string): void {
  invariant(
    Number.isInteger(value) && value >= 0 && value <= MAX_RECIPE_MINUTES,
    `${label}: liczba całkowita od 0 do ${MAX_RECIPE_MINUTES} minut`,
  );
}

/** Każdy wiersz przycięty i niepusty (pusty krok w aplikacji wyglądałby jak błąd). */
function nonEmptyLines(lines: readonly string[], emptyMessage: (n: number) => string): string[] {
  return lines.map((line, index) => {
    const trimmed = line.trim();
    invariant(trimmed.length > 0, emptyMessage(index + 1));
    invariant(
      trimmed.length <= RECIPE_LINE_MAX_LENGTH,
      `Wiersz ${index + 1}: najwyżej ${RECIPE_LINE_MAX_LENGTH} znaków`,
    );
    return trimmed;
  });
}

/**
 * Składniki jednej części: dodatnie gramy, każdy produkt raz w tej części, unikalne id w całym
 * przepisie (`ids`; dwa wiersze z jednym id zlałyby się przy zapisie). Zamienniki: dodatnie gramy,
 * inny produkt niż składnik, każdy raz.
 */
function validIngredients(
  ingredients: readonly RecipeIngredient[],
  labelPrefix: string,
  ids: IngredientIds,
): RecipeIngredient[] {
  const productIds = new Set<ProductId>();
  const { ingredients: ingredientIds, substitutes: substituteIds } = ids;
  return ingredients.map((ingredient, index) => {
    const label = `${labelPrefix} ${index + 1}`;
    invariant(ingredient.grams.value > 0, `${label}: gramatura musi być dodatnia`);
    invariant(
      !productIds.has(ingredient.productId),
      `${label}: ten sam produkt nie może wystąpić w tej części przepisu dwa razy`,
    );
    invariant(!ingredientIds.has(ingredient.id), `${label}: powtórzony identyfikator`);
    productIds.add(ingredient.productId);
    ingredientIds.add(ingredient.id);

    const substituteProducts = new Set<ProductId>();
    for (const [subIndex, substitute] of ingredient.substitutes.entries()) {
      const subLabel = `${label}, zamiennik ${subIndex + 1}`;
      invariant(substitute.grams.value > 0, `${subLabel}: gramatura musi być dodatnia`);
      invariant(
        substitute.productId !== ingredient.productId,
        `${subLabel}: składnik nie może być zamiennikiem samego siebie`,
      );
      invariant(
        !substituteProducts.has(substitute.productId),
        `${subLabel}: ten sam zamiennik jest podany dwa razy`,
      );
      invariant(!substituteIds.has(substitute.id), `${subLabel}: powtórzony identyfikator`);
      substituteProducts.add(substitute.productId);
      substituteIds.add(substitute.id);
    }
    return ingredient;
  });
}
