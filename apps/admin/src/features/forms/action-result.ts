import "server-only";
import { ConflictError, DomainError, NotFoundError, ValidationError, ZodError } from "@sano/core";
import { notFound } from "next/navigation";
import type { FormState } from "./form-state";

/**
 * Błąd use case'a → stan formularza. Błędy zod i konflikty trafiają do pól (po ścieżce, np.
 * `measures.0.unitId`), tak samo `ValidationError` (reguły domeny przypisane do pól), pozostałe
 * reguły domeny do komunikatu nad formularzem. Inne błędy lecą dalej
 * (error boundary), bo to awaria, nie zła dana.
 */
export function toFormError(error: unknown): FormState {
  if (error instanceof NotFoundError) notFound();
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
      const path = issue.path.join(".");
      fieldErrors[path] ??= issue.message;
    }
    return { status: "error", error: "Popraw zaznaczone pola.", fieldErrors, at: Date.now() };
  }
  if (error instanceof ValidationError) {
    return {
      status: "error",
      error: error.message,
      fieldErrors: { ...error.fieldErrors },
      at: Date.now(),
    };
  }
  if (error instanceof ConflictError) {
    return error.field
      ? {
          status: "error",
          error: error.message,
          fieldErrors: { [error.field]: error.message },
          at: Date.now(),
        }
      : { status: "error", error: error.message, fieldErrors: {}, at: Date.now() };
  }
  if (error instanceof DomainError) {
    return { status: "error", error: error.message, fieldErrors: {}, at: Date.now() };
  }
  throw error;
}
