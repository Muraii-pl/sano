import { Grams } from "../shared/grams";
import type { HouseholdMeasureId, ProductId, RecipeSectionId } from "../shared/ids";
import type { RecipeDetails, RecipeIngredient } from "./recipe";

/**
 * Odwołania do składników w krokach przepisu (np. „Rozgrzej 5 g oliwy”, gdy reszta oliwy idzie
 * do sosu). Krok to tekst ze znacznikami: `{{p:<productId>}}` w części głównej,
 * `{{p:<productId>@<sectionId>}}` w sekcji, z ilością `|<gramy>` na końcu (np. `{{p:…|5}}`).
 * Znacznik wskazuje parę (część, produkt), a nie wiersz, bo id wierszy zmieniają się przy zapisie;
 * id sekcji nadaje domena i repozytorium zapisuje je bez zmian, więc znaczniki i sekcje zmieniają
 * się razem.
 *
 * Wskazany wiersz: składnik z tym produktem w tej części, a gdy go nie ma, pierwszy zamiennik
 * z tym produktem. Ilość w gramach dla bazowej liczby porcji, jak gramatury składników.
 * Odwołanie bez ilości oznacza resztę: gramatura wiersza minus odwołania z ilością.
 * Odwołania niczego nie zmieniają w makro (opisują podział ilości, która jest już w składnikach).
 */

/**
 * Nazwa części głównej w odwołaniach (`{Główna / Oliwa z oliwek}`), zarezerwowana: sekcja nie może
 * się tak nazywać, bo odwołanie do niej byłoby nie do odróżnienia od części głównej.
 */
export const MAIN_PART_NAME = "Główna";

export interface StepReference {
  readonly productId: ProductId;
  /** Brak = część główna. */
  readonly sectionId?: RecipeSectionId;
  /** Brak = reszta wiersza. */
  readonly grams?: Grams;
}

export type StepSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "reference"; readonly reference: StepReference };

const UUID = "[0-9a-fA-F-]{36}";
const GRAMS = "\\d+(?:\\.\\d+)?";
const TOKEN = new RegExp(`\\{\\{p:(${UUID})(?:@(${UUID}))?(?:\\|(${GRAMS}))?\\}\\}`, "g");
/** Początek znacznika, który nie dał się odczytać (zostałby w aplikacji jako tekst). */
const BROKEN_TOKEN = "{{p:";

/** Tekst kroku → segmenty. Zepsuty znacznik zostaje tekstem (wyłapuje go `checkStepReferences`). */
export function parseStep(text: string): StepSegment[] {
  const segments: StepSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    // Grupa 1 jest w wyrażeniu obowiązkowa, więc przy dopasowaniu zawsze jest.
    const [, productId = "", sectionId, grams] = match;
    // Zbyt długa liczba (`Infinity`) to zepsuty znacznik: zostaje tekstem (razem z tekstem przed
    // nim, w następnym kawałku), a `checkStepReferences` zgłosi go przy kroku, zamiast rzucać przy
    // odczycie (wywróciłoby podgląd i ekran przepisu).
    if (grams !== undefined && !Number.isFinite(Number(grams))) continue;
    if (match.index > last) segments.push({ kind: "text", text: text.slice(last, match.index) });
    segments.push({
      kind: "reference",
      reference: {
        productId: productId.toLowerCase() as ProductId,
        sectionId: sectionId ? (sectionId.toLowerCase() as RecipeSectionId) : undefined,
        grams: grams === undefined ? undefined : Grams.of(Number(grams)),
      },
    });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ kind: "text", text: text.slice(last) });
  return segments;
}

/** Segmenty → tekst kroku do zapisu (odwrotność `parseStep`). */
export function stepToText(segments: readonly StepSegment[]): string {
  return segments
    .map((segment) => (segment.kind === "text" ? segment.text : referenceToken(segment.reference)))
    .join("");
}

function referenceToken({ productId, sectionId, grams }: StepReference): string {
  const section = sectionId ? `@${sectionId}` : "";
  const amount = grams ? `|${grams.value}` : "";
  return `{{p:${productId}${section}${amount}}}`;
}

/** Naruszenie reguły odwołania w konkretnym kroku (ścieżka jak pola formularza). */
export interface StepReferenceIssue {
  /** `steps.N` albo `sections.S.steps.N`. */
  readonly path: string;
  readonly message: string;
}

/** Wiersz, na który wskazuje odwołanie: gramatura dla bazowej liczby porcji i miara do wyświetlania. */
export interface ReferencedRow {
  readonly productId: ProductId;
  readonly grams: Grams;
  readonly measureId?: HouseholdMeasureId;
}

/** Odwołanie z ilością rozstrzygniętą (reszta policzona) i wskazanym wierszem. */
export interface ResolvedReference {
  readonly row: ReferencedRow;
  /** Gramy dla bazowej liczby porcji. */
  readonly grams: Grams;
}

export type ResolvedStepSegment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "reference"; readonly reference: ResolvedReference };

type Details = Pick<RecipeDetails, "ingredients" | "steps" | "sections">;
/** Nazwa produktu do komunikatu (z katalogu); bez niej komunikat mówi „składnik”. */
type ProductName = (productId: ProductId) => string | undefined;

/**
 * Reguły odwołań w krokach całego przepisu (część główna i sekcje):
 * - znacznik poprawny składniowo;
 * - wskazana sekcja istnieje, a produkt jest w niej składnikiem albo zamiennikiem;
 * - ilość > 0;
 * - suma ilości odwołań do jednego wiersza (ze wszystkich kroków) nie przekracza jego gramatury;
 * - najwyżej jedno odwołanie bez ilości (reszta) na wiersz i tylko przy reszcie > 0.
 * Błąd sumy i reszty trafia do każdego kroku z odwołaniem do tego wiersza (za dużą ilość mógł
 * wpisać każdy z nich), z nazwą części, gdy produkt jest w kilku częściach przepisu.
 */
export function checkStepReferences(
  details: Details,
  productName: ProductName = () => undefined,
): StepReferenceIssue[] {
  const rows = referencedRows(details);
  const sectionNames = new Map(details.sections.map((s) => [s.id, s.name]));
  const usage = new Map<string, RowUsage>();
  const issues: StepReferenceIssue[] = [];
  const name = (productId: ProductId) => {
    const found = productName(productId);
    return found ? `„${found}”` : "wskazanego produktu";
  };

  for (const step of allSteps(details)) {
    if (step.segments.some((s) => s.kind === "text" && s.text.includes(BROKEN_TOKEN))) {
      issues.push({
        path: step.path,
        message: `${step.label}: niepoprawne odwołanie do składnika`,
      });
    }
    for (const segment of step.segments) {
      if (segment.kind !== "reference") continue;
      const { productId, sectionId, grams } = segment.reference;
      if (sectionId !== undefined && !sectionNames.has(sectionId)) {
        issues.push({
          path: step.path,
          message: `${step.label}: odwołanie do sekcji, której nie ma w przepisie`,
        });
        continue;
      }
      const key = rowKey(sectionId, productId);
      const row = rows.get(key);
      if (!row) {
        // Nazwa części tylko wtedy, gdy krok wskazuje inną część niż swoja.
        const part =
          sectionId === step.sectionId
            ? sectionId
              ? "w tej sekcji"
              : "w części głównej"
            : sectionId
              ? `w sekcji „${sectionNames.get(sectionId)}”`
              : "w części głównej";
        issues.push({
          path: step.path,
          message: `${step.label}: ${part} nie ma ${name(productId)} (ani jako zamiennika)`,
        });
        continue;
      }
      if (grams !== undefined && grams.value <= 0) {
        issues.push({ path: step.path, message: `${step.label}: ilość musi być dodatnia` });
        continue;
      }
      const used = usage.get(key) ?? { referenced: 0, remainders: 0, steps: [] };
      usage.set(key, {
        referenced: used.referenced + (grams?.value ?? 0),
        remainders: used.remainders + (grams === undefined ? 1 : 0),
        steps: used.steps.some((s) => s.path === step.path) ? used.steps : [...used.steps, step],
      });
    }
  }

  // Produkty obecne w kilku częściach: w komunikacie sumy trzeba powiedzieć, o którą chodzi.
  const partsOfProduct = new Map<ProductId, number>();
  for (const row of rows.values()) {
    partsOfProduct.set(row.productId, (partsOfProduct.get(row.productId) ?? 0) + 1);
  }
  for (const [key, used] of usage) {
    const row = rows.get(key)!;
    const sectionId = key.startsWith("main|") ? undefined : (key.split("|")[0] as RecipeSectionId);
    const where =
      (partsOfProduct.get(row.productId) ?? 0) > 1
        ? sectionId
          ? ` z sekcji „${sectionNames.get(sectionId)}”`
          : " z części głównej"
        : "";
    const product = `${name(row.productId)}${where}`;
    const problem = exceeds(used.referenced, row.grams.value)
      ? `odwołania do ${product} we wszystkich krokach przekraczają ilość podaną w składnikach`
      : used.remainders > 1
        ? `najwyżej jedno odwołanie do ${product} bez ilości (reszta), pozostałym podaj ilość`
        : used.remainders === 1 && !exceeds(row.grams.value, used.referenced)
          ? `odwołania do ${product} z ilością zużywają całość, odwołanie bez ilości nie ma reszty`
          : undefined;
    if (!problem) continue;
    for (const step of used.steps) {
      issues.push({ path: step.path, message: `${step.label}: ${problem}` });
    }
  }
  return issues;
}

/**
 * Kroki przepisu z rozstrzygniętymi odwołaniami (reszta policzona), do przeliczenia na porcje.
 * Odwołanie, którego nie da się rozstrzygnąć (przepis odtworzony z bazy bez reguł zapisu), znika
 * z kroku zamiast wyłączyć ekran przepisu.
 */
export function resolveSteps(details: Details): {
  readonly steps: ResolvedStepSegment[][];
  readonly sections: ResolvedStepSegment[][][];
} {
  const rows = referencedRows(details);
  const parsed = allSteps(details);
  const referenced = referencedGrams(parsed);
  const resolve = (segments: StepSegment[]): ResolvedStepSegment[] =>
    segments.flatMap((segment): ResolvedStepSegment[] => {
      if (segment.kind === "text") return [segment];
      const { productId, sectionId, grams } = segment.reference;
      const key = rowKey(sectionId, productId);
      const row = rows.get(key);
      if (!row) return [];
      // Kilka odwołań bez ilości albo suma ponad gramaturę (możliwe tylko po `restore`, zapis ich
      // nie dopuszcza): każde dostaje całą resztę, a reszta nie spada poniżej 0 g. Świadomie.
      const remainder = Math.max(0, row.grams.value - (referenced.get(key) ?? 0));
      return [{ kind: "reference", reference: { row, grams: grams ?? Grams.of(remainder) } }];
    });

  const steps = parsed.filter((s) => s.sectionIndex === undefined).map((s) => resolve(s.segments));
  const sections = details.sections.map((_, index) =>
    parsed.filter((s) => s.sectionIndex === index).map((s) => resolve(s.segments)),
  );
  return { steps, sections };
}

interface RowUsage {
  readonly referenced: number;
  readonly remainders: number;
  /** Kroki z odwołaniem do wiersza (każdy raz), w kolejności przepisu. */
  readonly steps: readonly ParsedStep[];
}

/** Ile z wiersza opisują odwołania z ilością (do podpowiedzi „zostało X g” w formularzu). */
export interface StepReferenceBalance {
  /** Brak = część główna. */
  readonly sectionId?: RecipeSectionId;
  readonly productId: ProductId;
  /** Czy wiersz to zamiennik (składnika z tym produktem w tej części nie ma). */
  readonly isSubstitute: boolean;
  /** Gramatura wiersza dla bazowej liczby porcji. */
  readonly grams: Grams;
  /** Suma odwołań z ilością ze wszystkich kroków (bez reszty). */
  readonly referenced: number;
  /** Ile zostało do opisania w krokach (reszta, nie mniej niż 0), dla porcji bazowych. */
  readonly remaining: number;
}

/** Bilans odwołań dla każdego wiersza, który można wskazać, w kolejności części i składników. */
export function stepReferenceBalance(details: Details): StepReferenceBalance[] {
  const rows = referencedRows(details);
  const referenced = referencedGrams(allSteps(details));
  const substituteKeys = new Set(
    [
      ...details.ingredients.flatMap((i) =>
        i.substitutes.map((s) => rowKey(undefined, s.productId)),
      ),
      ...details.sections.flatMap((section) =>
        section.ingredients.flatMap((i) =>
          i.substitutes.map((s) => rowKey(section.id, s.productId)),
        ),
      ),
    ].filter((key) => !rowIsIngredient(details, key)),
  );
  return [...rows.entries()].map(([key, row]) => {
    const sectionPart = key.split("|")[0];
    return {
      sectionId: sectionPart === "main" ? undefined : (sectionPart as RecipeSectionId),
      productId: row.productId,
      isSubstitute: substituteKeys.has(key),
      grams: row.grams,
      referenced: referenced.get(key) ?? 0,
      remaining: Math.max(0, row.grams.value - (referenced.get(key) ?? 0)),
    };
  });
}

function rowIsIngredient(details: Details, key: string): boolean {
  return [
    ...details.ingredients.map((i) => rowKey(undefined, i.productId)),
    ...details.sections.flatMap((s) => s.ingredients.map((i) => rowKey(s.id, i.productId))),
  ].includes(key);
}

/** Suma odwołań z ilością na wiersz (klucz `rowKey`). */
function referencedGrams(steps: readonly ParsedStep[]): Map<string, number> {
  const referenced = new Map<string, number>();
  for (const step of steps) {
    for (const segment of step.segments) {
      if (segment.kind !== "reference" || !segment.reference.grams) continue;
      const key = rowKey(segment.reference.sectionId, segment.reference.productId);
      referenced.set(key, (referenced.get(key) ?? 0) + segment.reference.grams.value);
    }
  }
  return referenced;
}

/** Tolerancja na sumowanie ułamków (0,1 + 0,2), żeby suma równa wierszowi nie była „za duża”. */
function exceeds(value: number, limit: number): boolean {
  return value - limit > 1e-9;
}

function rowKey(sectionId: RecipeSectionId | undefined, productId: ProductId): string {
  return `${sectionId ?? "main"}|${productId}`;
}

/**
 * Wiersze, na które może wskazać odwołanie, po kluczu (część, produkt). Składnik wygrywa
 * z zamiennikiem tego samego produktu; z kilku zamienników tego samego produktu pierwszy.
 */
function referencedRows(details: Details): Map<string, ReferencedRow> {
  const rows = new Map<string, ReferencedRow>();
  const addPart = (sectionId: RecipeSectionId | undefined, list: readonly RecipeIngredient[]) => {
    for (const ingredient of list) rows.set(rowKey(sectionId, ingredient.productId), ingredient);
    for (const substitute of list.flatMap((i) => i.substitutes)) {
      const key = rowKey(sectionId, substitute.productId);
      if (!rows.has(key)) rows.set(key, substitute);
    }
  };
  addPart(undefined, details.ingredients);
  for (const section of details.sections) addPart(section.id, section.ingredients);
  return rows;
}

interface ParsedStep {
  readonly path: string;
  readonly label: string;
  /** Brak = część główna. */
  readonly sectionIndex?: number;
  /** Id sekcji kroku (brak = część główna), do porównania z częścią odwołania. */
  readonly sectionId?: RecipeSectionId;
  readonly segments: StepSegment[];
}

/** Kroki wszystkich części w kolejności przepisu, ze ścieżką pola i etykietą do komunikatu. */
function allSteps(details: Details): ParsedStep[] {
  return [
    ...details.steps.map((text, index) => ({
      path: `steps.${index}`,
      label: `Krok ${index + 1}`,
      segments: parseStep(text),
    })),
    ...details.sections.flatMap((section, sectionIndex) =>
      section.steps.map((text, index) => ({
        path: `sections.${sectionIndex}.steps.${index}`,
        label: `Sekcja „${section.name}”, krok ${index + 1}`,
        sectionIndex,
        sectionId: section.id,
        segments: parseStep(text),
      })),
    ),
  ];
}
