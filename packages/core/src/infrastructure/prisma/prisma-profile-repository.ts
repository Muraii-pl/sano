import type { Profile, ProfileId, ProfileRepository } from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError } from "../../application/errors";
import { mealTimeColumns, profileInclude, toProfile } from "./mappers";
import { sortByName } from "./sort";

export class PrismaProfileRepository implements ProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(): Promise<Profile[]> {
    const records = await this.prisma.profile.findMany({ include: profileInclude });
    return sortByName(records.map(toProfile), (p) => p.name);
  }

  async findById(id: ProfileId): Promise<Profile | null> {
    const record = await this.prisma.profile.findUnique({ where: { id }, include: profileInclude });
    return record ? toProfile(record) : null;
  }

  async isNameTaken(name: string, exceptId?: ProfileId): Promise<boolean> {
    const count = await this.prisma.profile.count({
      where: {
        name: { equals: name.trim(), mode: "insensitive" },
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
    return count > 0;
  }

  async save(profile: Profile, expectedVersion?: string): Promise<void> {
    const data = { name: profile.name, dailyKcalGoal: profile.dailyKcalGoal };
    // Posiłki szablonu zastępujemy w całości: nic nie wskazuje na ich id (dni mają kopię).
    const meals = profile.meals.map((meal, index) => ({
      position: index + 1,
      name: meal.name,
      ...mealTimeColumns(meal.time),
      groupId: meal.groupId,
    }));
    await this.prisma
      .$transaction(async (tx) => {
        if (expectedVersion === undefined) {
          await tx.profile.create({ data: { id: profile.id, ...data } });
        } else {
          const { count } = await tx.profile.updateMany({
            where: { id: profile.id, updatedAt: new Date(expectedVersion) },
            data,
          });
          if (count === 0) throw changedMeanwhile();
          await tx.profileMeal.deleteMany({ where: { profileId: profile.id } });
        }
        await tx.profileMeal.createMany({
          data: meals.map((meal) => ({ ...meal, profileId: profile.id })),
        });
      })
      .catch((error: unknown) => {
        if (isPrismaError(error, "P2002")) {
          throw new ConflictError(`Profil „${profile.name}” już istnieje`, "name");
        }
        // Grupa usunięta w międzyczasie (use case sprawdza grupy wcześniej).
        if (isPrismaError(error, "P2003")) {
          throw new ConflictError("Jedna z grup zniknęła w międzyczasie. Odśwież stronę.");
        }
        throw error;
      });
  }
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function changedMeanwhile(): ConflictError {
  return new ConflictError(
    "Profil zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę: niezapisane zmiany trzeba będzie wprowadzić ponownie.",
  );
}
