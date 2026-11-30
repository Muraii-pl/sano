import {
  DomainError,
  MeasureUnit,
  type MeasureUnitId,
  type MeasureUnitRepository,
} from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError, NotFoundError } from "../../application/errors";
import { sortByName } from "./sort";

export class PrismaMeasureUnitRepository implements MeasureUnitRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<MeasureUnit[]> {
    const records = await this.prisma.measureUnit.findMany();
    return sortByName(records.map(toUnit), (u) => u.name);
  }

  async findById(id: MeasureUnitId): Promise<MeasureUnit | null> {
    const record = await this.prisma.measureUnit.findUnique({ where: { id } });
    return record ? toUnit(record) : null;
  }

  async findByIds(ids: readonly MeasureUnitId[]): Promise<MeasureUnit[]> {
    if (ids.length === 0) return [];
    const records = await this.prisma.measureUnit.findMany({ where: { id: { in: [...ids] } } });
    return records.map(toUnit);
  }

  async isNameTaken(name: string, exceptId?: MeasureUnitId): Promise<boolean> {
    const count = await this.prisma.measureUnit.count({
      where: {
        name: { equals: name.trim(), mode: "insensitive" },
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
    return count > 0;
  }

  async save(unit: MeasureUnit): Promise<void> {
    try {
      await this.prisma.measureUnit.upsert({
        where: { id: unit.id },
        create: { id: unit.id, name: unit.name },
        update: { name: unit.name },
      });
    } catch (error) {
      // Wyścig z innym zapisem o tej samej nazwie (use case sprawdza ją wcześniej).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictError(`Miara „${unit.name}” już istnieje`, "name");
      }
      throw error;
    }
  }

  async delete(id: MeasureUnitId): Promise<void> {
    // Use case sprawdza użycia wcześniej; to łapie wyścig (produkt dostał miarę w międzyczasie,
    // `onDelete: Restrict`) i podwójne usunięcie.
    const { count } = await this.prisma.measureUnit
      .deleteMany({ where: { id } })
      .catch((error: unknown) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
          throw new DomainError("Nie można usunąć miary: używa jej produkt. Odśwież stronę.");
        }
        throw error;
      });
    if (count === 0) throw new NotFoundError("Miara", id);
  }

  async countProducts(ids: readonly MeasureUnitId[]): Promise<Map<MeasureUnitId, number>> {
    if (ids.length === 0) return new Map();
    const groups = await this.prisma.householdMeasure.groupBy({
      by: ["unitId"],
      where: { unitId: { in: [...ids] } },
      _count: { _all: true },
    });
    return new Map(groups.map((g) => [g.unitId as MeasureUnitId, g._count._all]));
  }
}

function toUnit(record: { id: string; name: string }): MeasureUnit {
  return MeasureUnit.create({ id: record.id as MeasureUnitId, name: record.name });
}
