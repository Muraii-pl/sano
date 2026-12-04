import type { ProductStatus, RecipeStatus } from "@sano/core";

/** Produkt i przepis mają ten sam cykl życia: szkic → opublikowany → archiwalny. */
export type LifecycleStatus = ProductStatus | RecipeStatus;

/** Etykiety statusów i ich wartości w adresie (`?status=szkic`). Polskie, jak reszta adresów. */
export const STATUS_LABELS: Record<LifecycleStatus, string> = {
  DRAFT: "Szkic",
  PUBLISHED: "Opublikowany",
  ARCHIVED: "Archiwalny",
};

const STATUS_PARAMS: Record<LifecycleStatus, string> = {
  DRAFT: "szkic",
  PUBLISHED: "opublikowany",
  ARCHIVED: "archiwalny",
};

export const STATUS_OPTIONS = (Object.keys(STATUS_PARAMS) as LifecycleStatus[]).map((status) => ({
  status,
  param: STATUS_PARAMS[status],
  label: STATUS_LABELS[status],
}));

/** Opcje listy wyboru statusu w filtrach (`Select`): wartość z adresu, nazwa po polsku. */
export const STATUS_SELECT_OPTIONS = STATUS_OPTIONS.map((option) => ({
  value: option.param,
  label: option.label,
}));

/** `?status=` → status domeny. Nieznana wartość = brak filtra (jak zły `?porcje=` w web). */
export function parseStatusParam(
  param: string | string[] | undefined,
): LifecycleStatus | undefined {
  const raw = Array.isArray(param) ? param[0] : param;
  return STATUS_OPTIONS.find((option) => option.param === raw)?.status;
}

export function statusParam(status: LifecycleStatus): string {
  return STATUS_PARAMS[status];
}
