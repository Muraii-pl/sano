import type { ScaledAmount, ScaledStep } from "@sano/domain";
import type { AmountDto, StepDto } from "./dto";

/**
 * Przeliczona ilość i krok → DTO. Wspólne dla ekranu przepisu (web) i podglądu kroków w formularzu
 * admina (`@sano/core/preview`), więc bez `server-only` i zależności serwerowych.
 */
export function toAmountDto(amount: ScaledAmount): AmountDto {
  return {
    productName: amount.product.name,
    grams: amount.grams.value,
    measure:
      amount.measure && amount.measureQuantity !== undefined
        ? { name: amount.measure.name, quantity: amount.measureQuantity }
        : undefined,
    nutritionPer100g: { ...amount.product.nutritionPer100g },
  };
}

export function toStepDto(step: ScaledStep): StepDto {
  return step.map((segment) =>
    segment.kind === "text"
      ? { kind: "text", text: segment.text }
      : { kind: "amount", amount: toAmountDto(segment.amount) },
  );
}
