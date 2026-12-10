// Osobny punkt wejścia bez "server-only": podgląd makro, kcal zamienników i kcal produktu
// w formularzach admina (komponenty klienckie). Same reguły domeny, tutaj tylko tekst z pól → liczby.
import {
  Grams,
  MAX_SERVINGS,
  Nutrition,
  Product,
  Recipe,
  Servings,
  checkKcalConsistency,
  checkStepReferences,
  checkSubstituteKcal,
  stepReferenceBalance,
  isPlausiblePer100g,
  nutritionPerServing,
  scaleRecipeSteps,
  type HouseholdMeasureId,
  type IngredientSubstituteId,
  type MeasureUnitId,
  type NutritionValues,
  type ProductId,
  type RecipeId,
  type RecipeIngredient,
  type RecipeIngredientId,
  type RecipeSectionId,
} from "@sano/domain";
import { decimalInput, parseDecimal } from "./application/form-input";
import { finiteOrNull, toKcalCheckDto } from "./application/catalog/kcal-check-dto";
import type { KcalCheckDto } from "./application/catalog/dto";
import { toStepDto } from "./application/recipes/amount-dto";
import type { RecipeProductOptionDto, StepDto, SubstituteKcalDto } from "./application/recipes/dto";
import {
  markupContext,
  markupParts,
  markupToStep,
  referenceMarkup,
} from "./application/recipes/step-markup";

export { renamePartInMarkup } from "./application/recipes/step-markup";
export { MAIN_PART_NAME } from "@sano/domain";

/** Wiersz formularza: wartości wybranego produktu na 100 g (brak = produkt niewybrany) i gramy z pola. */
export interface PreviewAmount {
  nutritionPer100g?: NutritionValues;
  grams: string;
}

export interface NutritionPreview {
  perServing: NutritionValues;
  /** Wiersze pominięte, bo nie mają produktu albo poprawnych gramów. */
  skipped: number;
}

/**
 * Liczba z pola tekstowego (z przecinkiem) albo `undefined`. Zawsze nieujemna: minus odrzuca już
 * `parseDecimal` (tylko cyfry). `isFinite` łapie bardzo długi ciąg cyfr (`Infinity`).
 */
function fieldNumber(text: string): number | undefined {
  const value = parseDecimal(text);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Próg z ustawień w procentach. Niepoprawny (tylko ręczny wpis w bazie) wyłącza podgląd, zamiast
 * rzucać z domeny w trakcie renderu i wywracać cały formularz. */
function validTolerance(percent: number): boolean {
  return Number.isFinite(percent) && percent >= 0;
}

function complete(row: PreviewAmount): { nutritionPer100g: NutritionValues; grams: number } | null {
  const grams = fieldNumber(row.grams);
  return row.nutritionPer100g && grams !== undefined && grams > 0
    ? { nutritionPer100g: row.nutritionPer100g, grams }
    : null;
}

/**
 * Makro na porcję z bieżących wierszy formularza (domena: `nutritionPerServing`). Niepełne wiersze
 * pomija i liczy. `null`, gdy liczba porcji jest niepoprawna (nie ma przez co dzielić).
 */
export function previewNutritionPerServing(
  rows: readonly PreviewAmount[],
  baseServings: string,
): NutritionPreview | null {
  const servings = parseDecimal(baseServings);
  if (typeof servings !== "number" || !Number.isInteger(servings)) return null;
  if (servings < 1 || servings > MAX_SERVINGS) return null;
  const lines = rows.map(complete);
  const valid = lines.filter((line) => line !== null);
  return {
    perServing: { ...nutritionPerServing(valid, servings) },
    skipped: lines.length - valid.length,
  };
}

/** Kcal zamiennika vs składnika (domena: `checkSubstituteKcal`); `null`, gdy któryś wiersz jest niepełny. */
export function previewSubstituteKcal(
  ingredient: PreviewAmount,
  substitute: PreviewAmount,
  tolerancePercent: number,
): SubstituteKcalDto | null {
  const a = complete(ingredient);
  const b = complete(substitute);
  if (!a || !b || !validTolerance(tolerancePercent)) return null;
  const check = checkSubstituteKcal(
    { nutritionPer100g: Nutrition.of(a.nutritionPer100g), grams: Grams.of(a.grams) },
    { nutritionPer100g: Nutrition.of(b.nutritionPer100g), grams: Grams.of(b.grams) },
    tolerancePercent / 100,
  );
  return {
    ingredientKcal: check.ingredientKcal,
    substituteKcal: check.substituteKcal,
    deviation: finiteOrNull(check.deviation),
    similar: check.similar,
    tolerancePercent,
  };
}

/** Pola wartości odżywczych formularza produktu (tekst, jak wpisał admin). */
export interface ProductNutritionFields {
  kcal: string;
  protein: string;
  fat: string;
  carbs: string;
}

/**
 * Wpisane kcal vs wyliczone z makro (domena: `checkKcalConsistency`). `null`, gdy któreś pole jest
 * puste albo niepoprawne, albo wartości przekraczają limity produktu (`isPlausiblePer100g`):
 * wtedy błąd pokaże walidacja przy zapisie, a ostrzeżenie by mu przeczyło.
 */
export function previewProductKcal(
  fields: ProductNutritionFields,
  tolerancePercent: number,
): KcalCheckDto | null {
  const kcal = fieldNumber(fields.kcal);
  const protein = fieldNumber(fields.protein);
  const fat = fieldNumber(fields.fat);
  const carbs = fieldNumber(fields.carbs);
  if (kcal === undefined || protein === undefined || fat === undefined || carbs === undefined) {
    return null;
  }
  const values = { kcal, protein, fat, carbs };
  if (!isPlausiblePer100g(values) || !validTolerance(tolerancePercent)) return null;
  const check = checkKcalConsistency(values, tolerancePercent / 100);
  return toKcalCheckDto(check, kcal, tolerancePercent);
}

/** Wiersz ilości z formularza przepisu (tekst z pól; pusta miara = bez miary). */
export interface PreviewRow {
  productId: string;
  grams: string;
  measureId: string;
}

export interface PreviewIngredientRow extends PreviewRow {
  substitutes: PreviewRow[];
}

/** Pola formularza przepisu potrzebne do podglądu kroków. */
export interface PreviewStepsForm {
  ingredients: readonly PreviewIngredientRow[];
  steps: readonly string[];
  sections: readonly {
    name: string;
    ingredients: readonly PreviewIngredientRow[];
    steps: readonly string[];
  }[];
}

export interface StepPreview {
  /** Krok tak, jak pokaże go aplikacja (dla bazowej liczby porcji). */
  segments: StepDto;
  /** Błąd odwołania w tym kroku (ten sam, który zwróci zapis). */
  error?: string;
}

/** Składnik (albo zamiennik) do wstawienia w krok przyciskiem „Wstaw składnik”. */
export interface ReferenceOption {
  /** Indeks części: 0 = główna, 1… = sekcje w kolejności formularza. */
  part: number;
  partName: string;
  productId: string;
  productName: string;
  isSubstitute: boolean;
  /** Gramatura wiersza (porcje bazowe) i ile z niej zostało do opisania w krokach (domena). */
  grams: number;
  remaining: number;
  /**
   * Znacznik do wstawienia w krok danej części (indeks jak `part`), bez ilości, np.
   * `{Oliwa z oliwek}` albo `{Sos / Oliwa z oliwek}`. Ilość dokleja `withAmount`. `null`, gdy
   * z tej części trzeba podać nazwę sekcji, a sekcja jeszcze jej nie ma.
   */
  markupByPart: (string | null)[];
}

export interface StepsPreview {
  steps: StepPreview[];
  sections: StepPreview[][];
  /** Wszystkie wiersze przepisu, które krok może wskazać, w kolejności części. */
  references: ReferenceOption[];
}

/**
 * `{Oliwa z oliwek}` + „2,5” → `{Oliwa z oliwek: 2,5 g}`; puste pole → bez ilości (reszta).
 * `null`, gdy w polu nie ma dodatniej liczby gramów (np. „5 kg”, „abc”, „0”).
 */
export function withAmount(markup: string, grams: string): string | null {
  const value = parseDecimal(grams);
  if (value === undefined) return markup;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return `${markup.slice(0, -1)}: ${decimalInput(value)} g}`;
}

/**
 * Podgląd kroków z odwołaniami do składników (`{Oliwa z oliwek: 5 g}`) na żywo: te same zamiany
 * (`step-markup.ts`) i reguły domeny (`checkStepReferences`, `scaleRecipe`) co zapis, z ilościami
 * dla bazowej liczby porcji. Niepełne wiersze składników są pomijane, więc odwołanie do nich pokaże
 * błąd „nie ma w składnikach”, tak jak zapis odrzuci niepełny wiersz.
 */
export function previewSteps(
  form: PreviewStepsForm,
  products: readonly RecipeProductOptionDto[],
): StepsPreview {
  const options = new Map(products.map((p) => [p.id, p]));
  let nextId = 0;
  const toRows = (rows: readonly PreviewIngredientRow[]): RecipeIngredient[] =>
    rows.flatMap((row) => {
      const amount = previewRowAmount(row, options);
      if (!amount) return [];
      return [
        {
          ...amount,
          id: `preview-${nextId++}` as RecipeIngredientId,
          substitutes: row.substitutes.flatMap((substitute) => {
            const sub = previewRowAmount(substitute, options);
            return sub ? [{ ...sub, id: `preview-${nextId++}` as IngredientSubstituteId }] : [];
          }),
        },
      ];
    });
  const ingredients = toRows(form.ingredients);
  const sections = form.sections.map((section, index) => ({
    id: previewSectionId(index),
    name: section.name.trim(),
    ingredients: toRows(section.ingredients),
    steps: section.steps,
  }));
  // Nazwy tylko produktów z wierszy formularza, jak przy zapisie (`toDetails`), żeby podgląd i zapis
  // rozpoznawały te same nazwy.
  const usedIds = new Set(
    [ingredients, ...sections.map((s) => s.ingredients)]
      .flat()
      .flatMap((i) => [i.productId, ...i.substitutes.map((s) => s.productId)]),
  );
  const ctx = markupContext(
    markupParts(ingredients, sections),
    products.filter((p) => usedIds.has(p.id as ProductId)),
  );
  const errors = new Map<string, string>();
  const convert = (steps: readonly string[], part: number, basePath: string) =>
    steps.map((step, index) => {
      const result = markupToStep(step, part, ctx);
      if (result.ok) return result.text;
      errors.set(`${basePath}.${index}`, result.error);
      // Krok z błędem bez odwołań: podgląd pokaże tekst, a reguły domeny go pominą.
      return step;
    });
  const details = {
    ingredients,
    steps: convert(form.steps, 0, "steps"),
    sections: sections.map((section, index) => ({
      ...section,
      steps: convert(section.steps, index + 1, `sections.${index}.steps`),
    })),
  };
  for (const issue of checkStepReferences(details, (id) => options.get(id)?.name)) {
    if (!errors.has(issue.path)) errors.set(issue.path, issue.message);
  }

  // Jedna porcja bazowa i jedna wybrana: ilości jak w formularzu (proporcja 1).
  const recipe = Recipe.restore({
    ...details,
    id: "preview" as RecipeId,
    status: "DRAFT",
    name: "",
    groupIds: [],
    prepTimeMinutes: 0,
    totalTimeMinutes: 0,
    baseServings: Servings.of(1),
    tips: [],
  });
  const scaled = scaleRecipeSteps(recipe, Servings.of(1), previewProducts(products));
  const toPreview = (steps: readonly StepDto[], basePath: string) =>
    steps.map((segments, index) => ({ segments, error: errors.get(`${basePath}.${index}`) }));
  const partCount = ctx.parts.length;
  const references = stepReferenceBalance(details).map((balance) => {
    const part = balance.sectionId ? sections.findIndex((s) => s.id === balance.sectionId) + 1 : 0;
    return {
      part,
      partName: ctx.parts[part]?.name ?? "",
      productId: balance.productId,
      productName: options.get(balance.productId)?.name ?? "",
      isSubstitute: balance.isSubstitute,
      grams: balance.grams.value,
      remaining: balance.remaining,
      markupByPart: Array.from(
        { length: partCount },
        (_, own) => referenceMarkup(balance.productId, part, own, ctx) ?? null,
      ),
    };
  });
  return {
    references,
    steps: toPreview(scaled.steps.map(toStepDto), "steps"),
    sections: scaled.sections.map((steps, index) =>
      toPreview(steps.map(toStepDto), `sections.${index}.steps`),
    ),
  };
}

/** Id sekcji w podglądzie: w formacie UUID, bo trafia do znacznika domeny. */
function previewSectionId(index: number): RecipeSectionId {
  return `00000000-0000-4000-8000-${String(index).padStart(12, "0")}` as RecipeSectionId;
}

/** Wiersz z wybranym produktem i poprawnymi gramami; miara tylko, jeśli należy do produktu. */
function previewRowAmount(row: PreviewRow, options: ReadonlyMap<string, RecipeProductOptionDto>) {
  const product = options.get(row.productId);
  const grams = fieldNumber(row.grams);
  if (!product || grams === undefined || grams <= 0) return null;
  const measure = product.measures.some((m) => m.id === row.measureId) ? row.measureId : undefined;
  return {
    productId: product.id as ProductId,
    grams: Grams.of(grams),
    measureId: measure as HouseholdMeasureId | undefined,
  };
}

/**
 * Produkty z opcji formularza jako obiekty domeny (do `scaleRecipeSteps`). Lista opcji się nie
 * zmienia w trakcie edycji, więc mapa jest liczona raz na listę (podgląd liczy się przy każdym znaku).
 */
const previewProductsCache = new WeakMap<
  readonly RecipeProductOptionDto[],
  Map<ProductId, Product>
>();

function previewProducts(products: readonly RecipeProductOptionDto[]): Map<ProductId, Product> {
  const cached = previewProductsCache.get(products);
  if (cached) return cached;
  const map = buildPreviewProducts(products);
  previewProductsCache.set(products, map);
  return map;
}

function buildPreviewProducts(
  products: readonly RecipeProductOptionDto[],
): Map<ProductId, Product> {
  return new Map(
    products.map((p) => [
      p.id as ProductId,
      Product.restore({
        id: p.id as ProductId,
        name: p.name,
        status: p.status,
        nutritionPer100g: Nutrition.of(p.nutritionPer100g),
        measures: p.measures.map((m) => ({
          id: m.id as HouseholdMeasureId,
          unitId: "" as MeasureUnitId,
          name: m.name,
          grams: Grams.of(m.grams),
        })),
      }),
    ]),
  );
}
