import { MAX_KCAL_PER_100G, MEASURE_NAME_MAX_LENGTH, PRODUCT_NAME_MAX_LENGTH } from "@sano/domain";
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
      .min(0, `${label}: wartość nie może być ujemna`)
      .max(max, `${label}: najwyżej ${max}`),
  );
}

const measureInput = z.object({
  /** Brak = nowa miara. Istniejące muszą należeć do edytowanego produktu. */
  id: z.uuid().optional(),
  name: z
    .string()
    .trim()
    .min(1, "Podaj nazwę miary")
    .max(MEASURE_NAME_MAX_LENGTH, `Nazwa miary: najwyżej ${MEASURE_NAME_MAX_LENGTH} znaków`),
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
  measures: z.array(measureInput).max(20, "Najwyżej 20 miar").default([]),
});
export type ProductDetailsInput = z.input<typeof productDetailsInput>;

export const productIdInput = z.object({ productId: z.uuid() });
export type ProductIdInput = z.input<typeof productIdInput>;
