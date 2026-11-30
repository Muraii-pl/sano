import "server-only";
import { MEASURE_NAME_MAX_LENGTH, PRODUCT_NAME_MAX_LENGTH } from "@sano/core";
import type { ProductFormLimits } from "./product-form";

/** Limity z domeny dla atrybutów `maxLength` (klient nie importuje `@sano/core`). */
export const PRODUCT_FORM_LIMITS: ProductFormLimits = {
  nameMaxLength: PRODUCT_NAME_MAX_LENGTH,
  measureNameMaxLength: MEASURE_NAME_MAX_LENGTH,
};
