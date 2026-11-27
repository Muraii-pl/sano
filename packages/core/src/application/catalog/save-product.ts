import { randomUUID } from "node:crypto";
import {
  DomainError,
  Grams,
  Nutrition,
  Product,
  type HouseholdMeasureId,
  type ProductDetails,
  type ProductId,
  type ProductRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../errors";
import { productDetailsInput, type ProductDetailsInput } from "./product-input";

/** Use case: nowy produkt. Zawsze powstaje jako szkic; do przepisów trafi po publikacji. */
export class CreateProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(rawInput: ProductDetailsInput): Promise<{ id: string }> {
    const input = productDetailsInput.parse(rawInput);
    await assertNameFree(this.products, input.name);
    const product = Product.draft(randomUUID() as ProductId, toDetails(input, []));
    await this.products.save(product);
    return { id: product.id };
  }
}

export const updateProductInput = productDetailsInput.extend({ productId: z.uuid() });
export type UpdateProductInput = z.input<typeof updateProductInput>;

/** Use case: edycja produktu. Domena dopuszcza tylko szkic. Miary bez id są nowe, pominięte zostaną usunięte. */
export class UpdateProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(rawInput: UpdateProductInput): Promise<void> {
    const input = updateProductInput.parse(rawInput);
    const id = input.productId as ProductId;
    const product = await this.products.findById(id);
    if (!product) throw new NotFoundError("Produkt", id);
    await assertNameFree(this.products, input.name, id);
    const existingIds = product.measures.map((m) => m.id);
    await this.products.save(product.update(toDetails(input, existingIds)));
  }
}

async function assertNameFree(products: ProductRepository, name: string, exceptId?: ProductId) {
  if (await products.isNameTaken(name, exceptId)) {
    throw new ConflictError(`Produkt „${name.trim()}” już istnieje`, "name");
  }
}

function toDetails(
  input: z.output<typeof productDetailsInput>,
  existingMeasureIds: readonly HouseholdMeasureId[],
): ProductDetails {
  return {
    name: input.name,
    nutritionPer100g: Nutrition.of({
      kcal: input.kcal,
      protein: input.protein,
      fat: input.fat,
      carbs: input.carbs,
    }),
    measures: input.measures.map((m) => {
      // Id spoza produktu nadpisałoby miarę innego produktu (zapis jest po id).
      if (m.id && !existingMeasureIds.includes(m.id as HouseholdMeasureId)) {
        throw new DomainError(`Miara „${m.name}” nie należy do tego produktu`);
      }
      return {
        id: (m.id ?? randomUUID()) as HouseholdMeasureId,
        name: m.name,
        grams: Grams.of(m.grams),
      };
    }),
  };
}
