import { randomUUID } from "node:crypto";
import {
  invariant,
  MEASURE_NAME_MAX_LENGTH,
  MeasureUnit,
  type MeasureUnitId,
  type MeasureUnitRepository,
} from "@sano/domain";
import { z } from "zod";
import { ConflictError, NotFoundError } from "../errors";
import { formatCount } from "../../presentation/format";
import type { MeasureUnitDto } from "./dto";

const PRODUCTS = { one: "produkt", few: "produkty", many: "produktów" };

/** Use case'y słownika miar domowych (sama nazwa; waga jest przy produkcie). */

const unitName = z
  .string()
  .trim()
  .min(1, "Podaj nazwę miary")
  .max(MEASURE_NAME_MAX_LENGTH, `Nazwa miary: najwyżej ${MEASURE_NAME_MAX_LENGTH} znaków`);

export const createMeasureUnitInput = z.object({ name: unitName });
export type CreateMeasureUnitInput = z.input<typeof createMeasureUnitInput>;

export const renameMeasureUnitInput = z.object({ unitId: z.uuid(), name: unitName });
export type RenameMeasureUnitInput = z.input<typeof renameMeasureUnitInput>;

export const measureUnitIdInput = z.object({ unitId: z.uuid() });
export type MeasureUnitIdInput = z.input<typeof measureUnitIdInput>;

export class ListMeasureUnits {
  constructor(private readonly units: MeasureUnitRepository) {}

  async execute(): Promise<MeasureUnitDto[]> {
    const units = await this.units.findAll();
    const counts = await this.units.countProducts(units.map((u) => u.id));
    return units.map((u) => ({ id: u.id, name: u.name, productCount: counts.get(u.id) ?? 0 }));
  }
}

export class CreateMeasureUnit {
  constructor(private readonly units: MeasureUnitRepository) {}

  async execute(rawInput: CreateMeasureUnitInput): Promise<{ id: string }> {
    const { name } = createMeasureUnitInput.parse(rawInput);
    await assertNameFree(this.units, name);
    const unit = MeasureUnit.create({ id: randomUUID() as MeasureUnitId, name });
    await this.units.save(unit);
    return { id: unit.id };
  }
}

/** Zmiana nazwy działa od razu we wszystkich produktach i przepisach (trzymają id, nie nazwę). */
export class RenameMeasureUnit {
  constructor(private readonly units: MeasureUnitRepository) {}

  async execute(rawInput: RenameMeasureUnitInput): Promise<void> {
    const input = renameMeasureUnitInput.parse(rawInput);
    const unit = await load(this.units, input.unitId);
    await assertNameFree(this.units, input.name, unit.id);
    await this.units.save(unit.rename(input.name));
  }
}

/** Usunąć można tylko miarę, której nie używa żaden produkt. */
export class DeleteMeasureUnit {
  constructor(private readonly units: MeasureUnitRepository) {}

  async execute(rawInput: MeasureUnitIdInput): Promise<void> {
    const unit = await load(this.units, measureUnitIdInput.parse(rawInput).unitId);
    const count = (await this.units.countProducts([unit.id])).get(unit.id) ?? 0;
    invariant(
      count === 0,
      `Nie można usunąć miary „${unit.name}”: używa jej ${formatCount(count, PRODUCTS)}`,
    );
    await this.units.delete(unit.id);
  }
}

async function load(units: MeasureUnitRepository, id: string): Promise<MeasureUnit> {
  const unit = await units.findById(id as MeasureUnitId);
  if (!unit) throw new NotFoundError("Miara", id);
  return unit;
}

async function assertNameFree(
  units: MeasureUnitRepository,
  name: string,
  exceptId?: MeasureUnitId,
) {
  if (await units.isNameTaken(name, exceptId)) {
    throw new ConflictError(`Miara „${name.trim()}” już istnieje`, "name");
  }
}
