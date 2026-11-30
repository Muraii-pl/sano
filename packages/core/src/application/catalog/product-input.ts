import { MAX_KCAL_PER_100G, PRODUCT_NAME_MAX_LENGTH } from "@sano/domain";
import { z } from "zod";
import { numberError, parseDecimal } from "../form-input";

/**
 * Liczba z formularza. Granice pól biorą stałe z domeny, żeby błąd trafił do konkretnego pola.
 * Reguły między polami (suma makro, powtórzona miara) sprawdza domena i zgłasza `DomainError`.
 */
function decimal(label: string, max: number) {
  return z.preprocess(
    parseDecimal,
    z
      .number({ error: numberError(label, "2,5") })
      // Bez `.min(0)`: `parseDecimal` przyjmuje tylko cyfry, więc „-1” daje już „podaj liczbę”.
      .max(max, `${label}: najwyżej ${max}`),
  );
}

const measureInput = z.object({
  /** Brak = nowa miara. Istniejące muszą należeć do edytowanego produktu. */
  id: z.uuid().optional(),
  /** Pozycja słownika miar. */
  unitId: z.uuid("Wybierz miarę"),
  grams: decimal("Waga miary", 10_000).refine((g) => g > 0, "Waga miary musi być większa od 0"),
});

/** Pola formularza produktu (tworzenie i edycja). */
export const productDetailsInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Podaj nazwę produktu")
    .max(PRODUCT_NAME_MAX_LENGTH, `Nazwa: najwyżej ${PRODUCT_NAME_MAX_LENGTH} znaków`),
  kcal: decimal("Kalorie", MAX_KCAL_PER_100G),
  protein: decimal("Białko", 100),
  fat: decimal("Tłuszcze", 100),
  carbs: decimal("Węglowodany", 100),
  measures: z
    .array(measureInput)
    .max(20, "Najwyżej 20 miar")
    .default([])
    // Ta sama reguła jest w domenie (`Product`); tutaj tylko po to, żeby błąd trafił do wiersza.
    .superRefine((measures, ctx) => {
      const seen = new Set<string>();
      measures.forEach((measure, index) => {
        if (seen.has(measure.unitId)) {
          ctx.addIssue({
            code: "custom",
            path: [index, "unitId"],
            message: "Ta miara jest już wyżej na liście",
          });
        }
        seen.add(measure.unitId);
      });
    }),
});
export type ProductDetailsInput = z.input<typeof productDetailsInput>;

export const productIdInput = z.object({ productId: z.uuid() });
export type ProductIdInput = z.input<typeof productIdInput>;
