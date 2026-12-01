import type { ProductStatus } from "@sano/core";

/** Etykiety statusów i ich wartości w adresie (`?status=szkic`). Polskie, jak reszta adresów. */
export const STATUS_LABELS: Record<ProductStatus, string> = {
  DRAFT: "Szkic",
  PUBLISHED: "Opublikowany",
  ARCHIVED: "Archiwalny",
};

const STATUS_PARAMS: Record<ProductStatus, string> = {
  DRAFT: "szkic",
  PUBLISHED: "opublikowany",
  ARCHIVED: "archiwalny",
};

export const STATUS_OPTIONS = (Object.keys(STATUS_PARAMS) as ProductStatus[]).map((status) => ({
  status,
  param: STATUS_PARAMS[status],
  label: STATUS_LABELS[status],
}));

/** `?status=` → status domeny. Nieznana wartość = brak filtra (jak zły `?porcje=` w web). */
export function parseStatusParam(param: string | string[] | undefined): ProductStatus | undefined {
  const raw = Array.isArray(param) ? param[0] : param;
  return STATUS_OPTIONS.find((option) => option.param === raw)?.status;
}

export function statusParam(status: ProductStatus): string {
  return STATUS_PARAMS[status];
}
