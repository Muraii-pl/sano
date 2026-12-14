import type { ProfileId, ShoppingList, ShoppingListId, ShoppingListRepository } from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError } from "../../application/errors";
import { shoppingListChildren, shoppingListInclude, toDbDate, toShoppingList } from "./mappers";

type Tx = Prisma.TransactionClient;

export class PrismaShoppingListRepository implements ShoppingListRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: ShoppingListId): Promise<ShoppingList | null> {
    const record = await this.prisma.shoppingList.findUnique({
      where: { id },
      include: shoppingListInclude,
    });
    return record ? toShoppingList(record) : null;
  }

  async findByOwner(ownerId: ProfileId): Promise<ShoppingList | null> {
    const record = await this.prisma.shoppingList.findUnique({
      where: { profileId: ownerId },
      include: shoppingListInclude,
    });
    return record ? toShoppingList(record) : null;
  }

  async findSharedWith(profileId: ProfileId): Promise<ShoppingList[]> {
    const records = await this.prisma.shoppingList.findMany({
      where: { sharedWith: { some: { profileId } } },
      include: shoppingListInclude,
      orderBy: { createdAt: "asc" },
    });
    return records.map(toShoppingList);
  }

  async save(list: ShoppingList, replaces?: ShoppingList): Promise<void> {
    await this.prisma
      .$transaction(async (tx) => {
        const dates = list.dates.map(toDbDate);
        if (list.isSaved) {
          await bumpVersion(tx, list);
          await tx.shoppingList.update({ where: { id: list.id }, data: { dates } });
          // Dzieci listy są małe (porcje, odhaczenia, udostępnienia): zastępujemy w całości.
          await tx.shoppingListRecipe.deleteMany({ where: { listId: list.id } });
          await tx.shoppingListCheck.deleteMany({ where: { listId: list.id } });
          await tx.shoppingListShare.deleteMany({ where: { listId: list.id } });
        } else {
          if (replaces) await deleteVersion(tx, replaces);
          await tx.shoppingList.create({ data: { id: list.id, profileId: list.ownerId, dates } });
        }
        const children = shoppingListChildren(list);
        await tx.shoppingListRecipe.createMany({ data: children.servings });
        await tx.shoppingListCheck.createMany({ data: children.checked });
        await tx.shoppingListShare.createMany({ data: children.sharedWith });
      })
      .catch((error: unknown) => {
        // Właściciel ma już listę (np. „Nowa lista” w dwóch kartach naraz).
        if (isPrismaError(error, "P2002")) throw changedMeanwhile();
        throw error;
      });
  }

  async delete(list: ShoppingList): Promise<void> {
    await this.prisma.$transaction((tx) => deleteVersion(tx, list));
  }
}

/** Zapis tylko na stanie, z którego policzono zmianę (wersja = `updatedAt`). */
async function bumpVersion(tx: Tx, list: ShoppingList): Promise<void> {
  const { count } = await tx.shoppingList.updateMany({
    where: { id: list.id, updatedAt: new Date(list.version!) },
    data: { updatedAt: new Date() },
  });
  if (count === 0) throw changedMeanwhile();
}

async function deleteVersion(tx: Tx, list: ShoppingList): Promise<void> {
  const { count } = await tx.shoppingList.deleteMany({
    where: { id: list.id, updatedAt: new Date(list.version!) },
  });
  if (count === 0) throw changedMeanwhile();
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function changedMeanwhile(): ConflictError {
  return new ConflictError("Lista zakupów zmieniła się w międzyczasie. Odśwież stronę.");
}
