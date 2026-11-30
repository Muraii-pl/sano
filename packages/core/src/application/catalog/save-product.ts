import { randomUUID } from "node:crypto";
import {
  DomainError,
  Grams,
  Nutrition,
  Product,
  type HouseholdMeasureId,
  type MeasureUnitId,
  type MeasureUnitRepository,
  type ProductDetails,
  type ProductId,
  type ProductRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../errors";
import { productDetailsInput, type ProductDetailsInput } from "./product-input";

/** Use case: nowy produkt. Zawsze powstaje jako szkic; do przepisów trafi po publikacji. */
export class CreateProduct {
  constructor(
    private readonly products: ProductRepository,
    private readonly units: MeasureUnitRepository,
  ) {}

  async execute(rawInput: ProductDetailsInput): Promise<{ id: string }> {
    const input = productDetailsInput.parse(rawInput);
    await assertNameFree(this.products, input.name);
    const details = await toDetails(input, [], this.units);
    const product = Product.draft(randomUUID() as ProductId, details);
    await this.products.save(product);
    return { id: product.id };
  }
}

export const updateProductInput = productDetailsInput.extend({ productId: z.uuid() });
export type UpdateProductInput = z.input<typeof updateProductInput>;

/** Use case: edycja produktu. Domena dopuszcza tylko szkic. Miary bez id są nowe, pominięte zostaną usunięte. */
export class UpdateProduct {
  constructor(
    private readonly products: ProductRepository,
    private readonly units: MeasureUnitRepository,
  ) {}

  async execute(rawInput: UpdateProductInput): Promise<void> {
    const input = updateProductInput.parse(rawInput);
    const id = input.productId as ProductId;
    const product = await this.products.findById(id);
    if (!product) throw new NotFoundError("Produkt", id);
    await assertNameFree(this.products, input.name, id);
    const existingIds = product.measures.map((m) => m.id);
    await this.products.save(product.update(await toDetails(input, existingIds, this.units)));
  }
}

async function assertNameFree(products: ProductRepository, name: string, exceptId?: ProductId) {
  if (await products.isNameTaken(name, exceptId)) {
    throw new ConflictError(`Produkt „${name.trim()}” już istnieje`, "name");
  }
}

async function toDetails(
  input: z.output<typeof productDetailsInput>,
  existingMeasureIds: readonly HouseholdMeasureId[],
  units: MeasureUnitRepository,
): Promise<ProductDetails> {
  const found = await units.findByIds([
    ...new Set(input.measures.map((m) => m.unitId)),
  ] as MeasureUnitId[]);
  const unitNames = new Map(found.map((u) => [u.id as string, u.name]));
  return {
    name: input.name,
    nutritionPer100g: Nutrition.of({
      kcal: input.kcal,
      protein: input.protein,
      fat: input.fat,
      carbs: input.carbs,
    }),
    measures: input.measures.map((m) => {
      const name = unitNames.get(m.unitId);
      if (name === undefined) {
        throw new DomainError("Wybrana miara nie istnieje w słowniku (mogła zostać usunięta)");
      }
      // Id spoza produktu nadpisałoby miarę innego produktu (zapis jest po id).
      if (m.id && !existingMeasureIds.includes(m.id as HouseholdMeasureId)) {
        throw new DomainError(`Miara „${name}” nie należy do tego produktu`);
      }
      return {
        id: (m.id ?? randomUUID()) as HouseholdMeasureId,
        unitId: m.unitId as MeasureUnitId,
        name,
        grams: Grams.of(m.grams),
      };
    }),
  };
}
