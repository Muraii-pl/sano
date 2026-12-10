import {
  MAIN_PART_NAME,
  MAX_RECIPE_MINUTES,
  MAX_SERVINGS,
  RECIPE_LINE_MAX_LENGTH,
  RECIPE_NAME_MAX_LENGTH,
} from "@sano/domain";
import { z } from "zod";
import { numberError, parseDecimal } from "../form-input";
import { RECIPE_LIST_LIMITS } from "./recipe-limits";

/**
 * Pola formularza przepisu (tworzenie i edycja), z sekcjami (sos, dip…). Granice biorą stałe
 * z domeny, a reguły między wierszami (powtórzony produkt w części, zamiennik = składnik, nazwa
 * sekcji) są powtórzone z `Recipe` tylko po to, żeby błąd trafił do konkretnego wiersza. Reguły
 * zależne od katalogu (produkt opublikowany, miara produktu) sprawdza domena
 * (`checkRecipeProducts`).
 *
 * Bez id sekcji, składników i zamienników: zapis zastępuje je w całości (patrz
 * `PrismaRecipeRepository`), więc use case nadaje nowe.
 */

const MAX_GRAMS = 10_000;
const {
  maxIngredients: MAX_INGREDIENTS,
  maxSubstitutes: MAX_SUBSTITUTES,
  maxLines: MAX_LINES,
} = RECIPE_LIST_LIMITS;

function wholeNumber(label: string, min: number, max: number, example: string) {
  return z.preprocess(
    parseDecimal,
    z
      .number({ error: numberError(label, example) })
      .int(`${label}: podaj liczbę całkowitą`)
      .min(min, `${label}: od ${min} do ${max}`)
      .max(max, `${label}: od ${min} do ${max}`),
  );
}

const grams = z.preprocess(
  parseDecimal,
  z
    .number({ error: numberError("Gramy", "120") })
    .positive("Gramy: więcej niż 0")
    .max(MAX_GRAMS, `Gramy: najwyżej ${MAX_GRAMS}`),
);

/** Pusta lista wyboru („bez miary”) → brak miary. */
const optionalMeasure = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.uuid("Wybierz miarę z listy").optional(),
);

const substituteInput = z.object({
  productId: z.uuid("Wybierz produkt"),
  grams,
  measureId: optionalMeasure,
});

const ingredientInput = z.object({
  productId: z.uuid("Wybierz produkt"),
  grams,
  measureId: optionalMeasure,
  substitutes: z
    .array(substituteInput)
    .max(MAX_SUBSTITUTES, `Najwyżej ${MAX_SUBSTITUTES} zamienników`)
    .default([]),
});

const ingredientList = z
  .array(ingredientInput)
  .max(MAX_INGREDIENTS, `Najwyżej ${MAX_INGREDIENTS} składników`)
  .default([]);

function lines(emptyMessage: string, max: number, tooMany: string) {
  return z
    .array(
      z
        .string()
        .trim()
        .min(1, emptyMessage)
        .max(RECIPE_LINE_MAX_LENGTH, `Najwyżej ${RECIPE_LINE_MAX_LENGTH} znaków`),
    )
    .max(max, tooMany)
    .default([]);
}

const sectionInput = z.object({
  name: z.string().trim().min(1, "Podaj nazwę sekcji, np. Sos czosnkowy"),
  ingredients: ingredientList,
  steps: lines(
    "Wpisz treść kroku albo usuń wiersz",
    MAX_LINES,
    `Najwyżej ${MAX_LINES} kroków w sekcji`,
  ),
});

export const recipeDetailsInput = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Podaj nazwę przepisu")
      .max(RECIPE_NAME_MAX_LENGTH, `Nazwa: najwyżej ${RECIPE_NAME_MAX_LENGTH} znaków`),
    groupIds: z
      .array(z.uuid())
      .min(1, "Wybierz co najmniej jedną grupę")
      .transform((ids) => [...new Set(ids)]),
    prepTimeMinutes: wholeNumber("Czas przygotowania", 0, MAX_RECIPE_MINUTES, "15"),
    totalTimeMinutes: wholeNumber("Czas łączny", 0, MAX_RECIPE_MINUTES, "30"),
    baseServings: wholeNumber("Porcje", 1, MAX_SERVINGS, "2"),
    ingredients: ingredientList,
    steps: lines("Wpisz treść kroku albo usuń wiersz", MAX_LINES, `Najwyżej ${MAX_LINES} kroków`),
    // Bez `default`: brak listy to złe żądanie (zapis skasowałby sekcje), pustą wysyła się jawnie.
    // Bez limitu liczby sekcji i długości nazwy (zaufanie do admina, decyzja 2026-12-10).
    sections: z.array(sectionInput),
    tips: lines(
      "Wpisz treść wskazówki albo usuń wiersz",
      MAX_LINES,
      `Najwyżej ${MAX_LINES} wskazówek`,
    ),
  })
  .superRefine((recipe, ctx) => {
    if (recipe.totalTimeMinutes < recipe.prepTimeMinutes) {
      ctx.addIssue({
        code: "custom",
        path: ["totalTimeMinutes"],
        message: "Czas łączny nie może być krótszy niż czas przygotowania",
      });
    }
    checkIngredientRows(recipe.ingredients, ["ingredients"], ctx);
    const sectionNames = new Set<string>();
    recipe.sections.forEach((section, index) => {
      const key = section.name.toLocaleLowerCase("pl");
      if (key === MAIN_PART_NAME.toLocaleLowerCase("pl")) {
        ctx.addIssue({
          code: "custom",
          path: ["sections", index, "name"],
          message: `Nazwa „${MAIN_PART_NAME}” oznacza w odwołaniach część główną: wybierz inną`,
        });
      }
      if (sectionNames.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["sections", index, "name"],
          message: "Sekcja o tej nazwie jest już wyżej",
        });
      }
      sectionNames.add(key);
      checkIngredientRows(section.ingredients, ["sections", index, "ingredients"], ctx);
    });
  });
export type RecipeDetailsInput = z.input<typeof recipeDetailsInput>;

/**
 * Powtórzenia w wierszach jednej części przepisu (produkt raz w części, zamiennik inny niż
 * składnik i raz przy nim), z błędem przy wierszu. Ta sama reguła co w `Recipe.create`.
 */
function checkIngredientRows(
  ingredients: readonly z.output<typeof ingredientInput>[],
  basePath: (string | number)[],
  ctx: z.RefinementCtx,
): void {
  const ingredientProducts = new Set<string>();
  ingredients.forEach((ingredient, index) => {
    if (ingredientProducts.has(ingredient.productId)) {
      ctx.addIssue({
        code: "custom",
        path: [...basePath, index, "productId"],
        message: "Ten produkt jest już wyżej w tej części przepisu",
      });
    }
    ingredientProducts.add(ingredient.productId);
    const substituteProducts = new Set<string>();
    ingredient.substitutes.forEach((substitute, subIndex) => {
      const path = [...basePath, index, "substitutes", subIndex, "productId"];
      if (substitute.productId === ingredient.productId) {
        ctx.addIssue({
          code: "custom",
          path,
          message: "Zamiennik musi być innym produktem niż składnik",
        });
      } else if (substituteProducts.has(substitute.productId)) {
        ctx.addIssue({ code: "custom", path, message: "Ten zamiennik jest już wyżej" });
      }
      substituteProducts.add(substitute.productId);
    });
  });
}

export const recipeIdInput = z.object({ recipeId: z.uuid() });
export type RecipeIdInput = z.input<typeof recipeIdInput>;
