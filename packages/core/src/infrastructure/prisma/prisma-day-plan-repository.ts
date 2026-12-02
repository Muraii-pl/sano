import type { DayPlan, DayPlanRepository, ProfileId } from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError } from "../../application/errors";
import { dayPlanInclude, mealTimeColumns, toDayPlan, toDbDate } from "./mappers";

export class PrismaDayPlanRepository implements DayPlanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByProfileAndDate(profileId: ProfileId, date: string): Promise<DayPlan | null> {
    const record = await this.prisma.dayPlan.findUnique({
      where: { profileId_date: { profileId, date: toDbDate(date) } },
      include: dayPlanInclude,
    });
    return record ? toDayPlan(record) : null;
  }

  async findInRange(profileId: ProfileId, from: string, to: string): Promise<DayPlan[]> {
    const records = await this.prisma.dayPlan.findMany({
      where: { profileId, date: { gte: toDbDate(from), lte: toDbDate(to) } },
      include: dayPlanInclude,
      orderBy: { date: "asc" },
    });
    return records.map(toDayPlan);
  }

  async save(plan: DayPlan): Promise<void> {
    if (!plan.isSaved) {
      await this.prisma.dayPlan
        .create({
          data: {
            id: plan.id,
            profileId: plan.profileId,
            date: toDbDate(plan.date),
            meals: {
              create: plan.meals.map((meal) => ({
                id: meal.id,
                position: meal.position,
                name: meal.name,
                ...mealTimeColumns(meal.time),
                groupId: meal.groupId ?? null,
                recipeId: meal.recipeId ?? null,
                servings: meal.servings.value,
                state: meal.state,
              })),
            },
          },
        })
        .catch((error: unknown) => {
          // Dzień profilu już istnieje (np. pierwsza zmiana w dwóch kartach naraz).
          if (isPrismaError(error, "P2002")) throw changedMeanwhile();
          throw error;
        });
      return;
    }
    await this.prisma.$transaction(async (tx) => {
      // Wersja planu: zapis tylko na stanie, z którego zmiana została policzona.
      const { count } = await tx.dayPlan.updateMany({
        where: { id: plan.id, updatedAt: new Date(plan.version!) },
        data: { updatedAt: new Date() },
      });
      if (count === 0) throw changedMeanwhile();
      // Posiłki dnia nie zmieniają układu (kopia szablonu), więc aktualizacja po id.
      for (const meal of plan.meals) {
        await tx.mealSlot.update({
          where: { id: meal.id },
          data: {
            recipeId: meal.recipeId ?? null,
            servings: meal.servings.value,
            state: meal.state,
          },
        });
      }
    });
  }
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function changedMeanwhile(): ConflictError {
  return new ConflictError(
    "Plan dnia zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę.",
  );
}
