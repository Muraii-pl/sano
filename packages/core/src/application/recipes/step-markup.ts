import {
  Grams,
  MAIN_PART_NAME,
  RECIPE_LINE_MAX_LENGTH,
  parseStep,
  stepToText,
  type ProductId,
  type RecipeSectionId,
  type StepReference,
} from "@sano/domain";
import { decimalInput, parseDecimal } from "../form-input";

/**
 * Odwołania do składników w krokach w postaci, którą admin pisze w polu kroku:
 * `{Oliwa z oliwek}`, `{Oliwa z oliwek: 5 g}`, `{Sos jogurtowy / Oliwa z oliwek: 5 g}`.
 * Zamiana na znaczniki domeny (`{{p:<produkt>@<sekcja>|5}}`, `recipe-step.ts`) przy zapisie
 * i z powrotem w formularzu edycji, po aktualnych nazwach produktów i sekcji. Bez `server-only`
 * i `node:*`: korzysta z niej też podgląd w przeglądarce (`@sano/core/preview`).
 *
 * Która część, gdy przed nazwą produktu nie ma nazwy części (decyzja 2026-12-10): najpierw część
 * kroku, potem jedyna inna część z tym produktem; przy kilku błąd z prośbą o nazwę części.
 * Reguły odwołań (ilość, suma, reszta) sprawdza domena (`checkStepReferences`).
 */

/** Część przepisu dla znaczników; pierwsza na liście to część główna. */
export interface MarkupPart {
  /** Brak = część główna. */
  readonly sectionId?: string;
  readonly name: string;
  /** Produkty składników i zamienników tej części. */
  readonly productIds: ReadonlySet<string>;
}

export interface MarkupContext {
  /** `[0]` = część główna, potem sekcje w kolejności. */
  readonly parts: readonly MarkupPart[];
  readonly productName: (productId: string) => string | undefined;
  /** Id produktu po nazwie (bez rozróżniania wielkości liter, przycięta). */
  readonly productIdByName: (name: string) => string | undefined;
}

export type MarkupResult = { ok: true; text: string } | { ok: false; error: string };

interface PartRows {
  readonly productId: string;
  readonly substitutes: readonly { readonly productId: string }[];
}

/** Części do znaczników z wierszy formularza albo przepisu (te same pola). */
export function markupParts(
  ingredients: readonly PartRows[],
  sections: readonly {
    readonly id?: string;
    readonly name: string;
    readonly ingredients: readonly PartRows[];
  }[],
): MarkupPart[] {
  const productIds = (rows: readonly PartRows[]) =>
    new Set(rows.flatMap((row) => [row.productId, ...row.substitutes.map((s) => s.productId)]));
  return [
    { name: MAIN_PART_NAME, productIds: productIds(ingredients) },
    ...sections.map((section) => ({
      sectionId: section.id,
      name: section.name.trim(),
      productIds: productIds(section.ingredients),
    })),
  ];
}

/** Kontekst z listy produktów (id i nazwa). */
export function markupContext(
  parts: readonly MarkupPart[],
  products: readonly { readonly id: string; readonly name: string }[],
): MarkupContext {
  const names = new Map(products.map((p) => [p.id, p.name]));
  const ids = new Map(products.map((p) => [nameKey(p.name), p.id]));
  return {
    parts,
    productName: (id) => names.get(id),
    productIdByName: (name) => ids.get(nameKey(name)),
  };
}

const MARKUP = /\{([^{}]*)\}/g;
/** Ilość po ostatnim „:”: liczba gramów z opcjonalnym „g” (`5`, `2,5 g`). */
const GRAMS_TEXT = /^(\d+(?:[.,]\d+)?)\s*g?$/;

/**
 * Tekst kroku z formularza → tekst ze znacznikami domeny. Każde `{…}` to odwołanie.
 * Sekcje muszą mieć już id (`MarkupPart.sectionId`), bo trafia ono do znacznika.
 * Znacznik jest dłuższy niż nazwa, więc po zamianie krok może przekroczyć limit długości
 * domeny: wtedy błąd przy kroku, a nie ogólny błąd zapisu.
 * @param ownPart indeks części kroku w `ctx.parts`.
 */
export function markupToStep(text: string, ownPart: number, ctx: MarkupContext): MarkupResult {
  let error: string | undefined;
  const converted = text.replace(MARKUP, (whole, content: string) => {
    if (error) return whole;
    const reference = toReference(content, ownPart, ctx);
    if ("error" in reference) {
      error = reference.error;
      return whole;
    }
    return stepToText([{ kind: "reference", reference }]);
  });
  if (error) return { ok: false, error };
  if (
    converted.trim().length > RECIPE_LINE_MAX_LENGTH &&
    text.trim().length <= RECIPE_LINE_MAX_LENGTH
  ) {
    return {
      ok: false,
      error: `Po zapisie odwołań krok ma ${converted.trim().length} znaków, a może mieć najwyżej ${RECIPE_LINE_MAX_LENGTH}: skróć tekst albo usuń część odwołań`,
    };
  }
  return { ok: true, text: converted };
}

/** Tekst kroku ze znacznikami domeny → tekst do pola formularza (nazwa części tylko, gdy potrzebna). */
export function stepToMarkup(text: string, ownPart: number, ctx: MarkupContext): string {
  return parseStep(text)
    .map((segment) => {
      if (segment.kind === "text") return segment.text;
      const { productId, sectionId, grams } = segment.reference;
      const part = sectionId ? ctx.parts.findIndex((p) => p.sectionId === sectionId) : 0;
      return referenceMarkup(productId, part, ownPart, ctx, grams?.value) ?? `{${productId}}`;
    })
    .join("");
}

/**
 * Odwołanie w postaci z formularza, np. `{Oliwa z oliwek: 5 g}`; nazwa części tylko wtedy, gdy
 * bez niej odwołanie z kroku części `ownPart` wskazałoby inną część (albo byłoby niejednoznaczne).
 * `undefined`, gdy potrzebna jest nazwa części, a sekcja jeszcze jej nie ma (nowa w formularzu).
 */
export function referenceMarkup(
  productId: string,
  part: number,
  ownPart: number,
  ctx: MarkupContext,
  grams?: number,
): string | undefined {
  const name = ctx.productName(productId) ?? productId;
  const guessed = partWithoutLabel(productId, ownPart, ctx);
  const partName = ctx.parts[part]?.name ?? "";
  const needsPart = !("part" in guessed && guessed.part === part);
  if (needsPart && partName === "") return undefined;
  const label = needsPart ? `${partName} / ${name}` : name;
  const amount = grams !== undefined ? `: ${decimalInput(grams)} g` : "";
  return `{${label}${amount}}`;
}

/**
 * Zmiana nazwy sekcji w formularzu: odwołania `{Stara / …}` → `{Nowa / …}` (bez rozróżniania
 * wielkości liter, jak przy odczycie), żeby nie wskazały nagle innej części albo niczego.
 */
export function renamePartInMarkup(text: string, oldName: string, newName: string): string {
  const escaped = oldName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Funkcja zamiast tekstu zamiennika: „$” w nazwie nie może znaczyć wzorca.
  return text.replace(new RegExp(`\\{\\s*${escaped}\\s*/`, "giu"), () => `{${newName.trim()} /`);
}

/**
 * Treść `{…}` → odwołanie. Najpierw cała treść jako nazwa (produkt może się nazywać np.
 * „Mąka typ: 650”), dopiero potem podział na nazwę i ilość po ostatnim „:”.
 */
function toReference(
  content: string,
  ownPart: number,
  ctx: MarkupContext,
): StepReference | { error: string } {
  const text = content.trim();
  if (text === "") {
    return { error: "Puste odwołanie {}: wpisz nazwę składnika, np. {Oliwa z oliwek: 5 g}" };
  }
  const whole = resolveLabel(text, ownPart, ctx);
  if (whole) return toStepReference(whole, undefined, ctx);

  const colon = text.lastIndexOf(":");
  if (colon >= 0) {
    const label = text.slice(0, colon).trim();
    const amountText = text.slice(colon + 1).trim();
    const target = resolveLabel(label, ownPart, ctx);
    if (target) {
      const match = GRAMS_TEXT.exec(amountText);
      const grams = match ? parseDecimal(match[1]) : undefined;
      if (typeof grams !== "number" || !Number.isFinite(grams)) {
        // Cytat skrócony: wklejony ciąg cyfr nie może rozepchnąć komunikatu.
        const quoted = amountText.length > 20 ? `${amountText.slice(0, 20)}…` : amountText;
        return {
          error: `„${quoted}”: podaj ilość w gramach, np. {${label}: 5 g} (bez ilości = reszta)`,
        };
      }
      return toStepReference(target, grams, ctx);
    }
    if (GRAMS_TEXT.test(amountText)) {
      return { error: `Nie ma „${label}” w składnikach przepisu (ani w zamiennikach)` };
    }
  }
  return { error: `Nie ma „${text}” w składnikach przepisu (ani w zamiennikach)` };
}

function toStepReference(
  target: Target,
  grams: number | undefined,
  ctx: MarkupContext,
): StepReference | { error: string } {
  if ("error" in target) return target;
  const sectionId = ctx.parts[target.part]?.sectionId;
  return {
    productId: target.productId as ProductId,
    sectionId: sectionId as RecipeSectionId | undefined,
    grams: grams === undefined ? undefined : Grams.of(grams),
  };
}

type Target = { part: number; productId: string } | { error: string };

/**
 * `Nazwa` albo `Część / Nazwa` (nazwy mogą zawierać „/”, więc próbujemy każdego podziału).
 * `null`, gdy nic nie pasuje (ani produkt, ani część z produktem); błąd, gdy produkt jest, ale
 * nie we wskazanej części albo bez części jest niejednoznaczny.
 */
function resolveLabel(label: string, ownPart: number, ctx: MarkupContext): Target | null {
  const whole = ctx.productIdByName(label);
  if (whole) {
    const found = partWithoutLabel(whole, ownPart, ctx);
    return "part" in found ? { part: found.part, productId: whole } : found;
  }
  for (let i = label.indexOf("/"); i >= 0; i = label.indexOf("/", i + 1)) {
    const partName = nameKey(label.slice(0, i));
    const productId = ctx.productIdByName(label.slice(i + 1));
    // Część główna ma zarezerwowaną nazwę (sekcja nie może się tak nazywać), więc jest pierwsza.
    const part = ctx.parts.findIndex((p) => nameKey(p.name) === partName);
    if (part < 0 || !productId) continue;
    if (!ctx.parts[part]?.productIds.has(productId)) {
      return {
        error: `W części „${ctx.parts[part]?.name}” nie ma „${ctx.productName(productId)}”`,
      };
    }
    return { part, productId };
  }
  return null;
}

/** Część dla odwołania bez nazwy części: część kroku, a potem jedyna inna z tym produktem. */
function partWithoutLabel(
  productId: string,
  ownPart: number,
  ctx: MarkupContext,
): { part: number } | { error: string } {
  if (ctx.parts[ownPart]?.productIds.has(productId)) return { part: ownPart };
  const parts = ctx.parts.flatMap((p, index) => (p.productIds.has(productId) ? [index] : []));
  const name = ctx.productName(productId) ?? productId;
  if (parts.length === 1) return { part: parts[0]! };
  if (parts.length === 0) {
    return { error: `Nie ma „${name}” w składnikach przepisu (ani w zamiennikach)` };
  }
  const example = ctx.parts[parts[0]!]!.name;
  return {
    error: `„${name}” jest w kilku częściach przepisu: podaj część, np. {${example} / ${name}}`,
  };
}

function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase("pl");
}
