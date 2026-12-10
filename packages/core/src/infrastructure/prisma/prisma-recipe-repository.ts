import {
  type Recipe,
  type RecipeFilter,
  type RecipeId,
  type RecipeRepository,
  type RecipeStatus,
} from "@sano/domain";
import { Prisma, type PrismaClient } from "@sano/db";
import { ConflictError } from "../../application/errors";
import { recipeInclude, toRecipe } from "./mappers";
import { sortByName } from "./sort";

export class PrismaRecipeRepository implements RecipeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: RecipeId): Promise<Recipe | null> {
    const record = await this.prisma.recipe.findUnique({ where: { id }, include: recipeInclude });
    return record ? toRecipe(record) : null;
  }

  async findByIds(ids: readonly RecipeId[]): Promise<Recipe[]> {
    if (ids.length === 0) return [];
    const records = await this.prisma.recipe.findMany({
      where: { id: { in: [...ids] } },
      include: recipeInclude,
    });
    return records.map(toRecipe);
  }

  async findAll(filter: RecipeFilter = {}): Promise<Recipe[]> {
    const query = filter.query?.trim();
    const records = await this.prisma.recipe.findMany({
      where: {
        status: filter.status,
        name: query ? { contains: query, mode: "insensitive" } : undefined,
        groups: filter.groupId ? { some: { groupId: filter.groupId } } : undefined,
      },
      include: recipeInclude,
    });
    return sortByName(records.map(toRecipe), (r) => r.name);
  }

  async save(recipe: Recipe, expected?: { status: RecipeStatus; version?: string }): Promise<void> {
    const data = {
      name: recipe.name,
      status: recipe.status,
      // Bez `imageUrl`: zdjęcie zmienia tylko `changeImage` (osobny formularz), więc zapis treści
      // z formularza otwartego przed wgraniem zdjęcia go nie cofnie. Nowy przepis: domyślnie null.
      prepTimeMinutes: recipe.prepTimeMinutes,
      totalTimeMinutes: recipe.totalTimeMinutes,
      baseServings: recipe.baseServings.value,
      steps: [...recipe.steps],
      tips: [...recipe.tips],
    };
    await this.prisma
      .$transaction(async (tx) => {
        const { count } = expected
          ? await tx.recipe.updateMany({
              where: {
                id: recipe.id,
                status: expected.status,
                updatedAt: expected.version ? new Date(expected.version) : undefined,
              },
              data,
            })
          : await tx.recipe.create({ data: { id: recipe.id, ...data } }).then(() => ({ count: 1 }));
        if (count === 0) throw changedMeanwhile();

        // Grupy, sekcje, składniki i zamienniki zastępujemy w całości: nic spoza przepisu nie
        // wskazuje na ich id (plan dnia wskazuje przepis), a „usuń i wstaw” omija unikalność
        // produktu w części przy zamianie produktów między wierszami. Składniki sekcji
        // i zamienniki usuwa kaskada (składniki części głównej usuwamy jawnie).
        await tx.recipeGroupMember.deleteMany({ where: { recipeId: recipe.id } });
        await tx.recipeGroupMember.createMany({
          data: recipe.groupIds.map((groupId) => ({ recipeId: recipe.id, groupId })),
        });
        await tx.recipeSection.deleteMany({ where: { recipeId: recipe.id } });
        await tx.recipeIngredient.deleteMany({ where: { recipeId: recipe.id } });
        await tx.recipeSection.createMany({
          data: recipe.sections.map((section, position) => ({
            id: section.id,
            recipeId: recipe.id,
            name: section.name,
            position,
            steps: [...section.steps],
          })),
        });
        // Dwa zapytania niezależnie od liczby sekcji i składników (id nadaje domena), żeby duży
        // przepis nie przekroczył limitu czasu interaktywnej transakcji Prisma.
        const parts = [
          { sectionId: null, ingredients: recipe.ingredients },
          ...recipe.sections.map((s) => ({ sectionId: s.id, ingredients: s.ingredients })),
        ];
        const rows = parts.flatMap(({ sectionId, ingredients }) =>
          ingredients.map((ingredient, position) => ({ sectionId, ingredient, position })),
        );
        await tx.recipeIngredient.createMany({
          data: rows.map(({ sectionId, ingredient, position }) => ({
            id: ingredient.id,
            recipeId: recipe.id,
            sectionId,
            position,
            productId: ingredient.productId,
            grams: ingredient.grams.value,
            measureId: ingredient.measureId ?? null,
          })),
        });
        await tx.ingredientSubstitute.createMany({
          data: rows.flatMap(({ ingredient }) =>
            ingredient.substitutes.map((s) => ({
              id: s.id,
              recipeIngredientId: ingredient.id,
              productId: s.productId,
              grams: s.grams.value,
              measureId: s.measureId ?? null,
            })),
          ),
        });
      })
      .catch((error: unknown) => {
        // Grupa, produkt albo miara usunięte w międzyczasie (use case sprawdza je wcześniej).
        if (isPrismaError(error, "P2003")) {
          throw new ConflictError(
            "Grupa, produkt albo miara zniknęły w międzyczasie. Odśwież stronę.",
          );
        }
        throw error;
      });
  }

  async changeStatus(id: RecipeId, from: RecipeStatus, to: RecipeStatus): Promise<void> {
    // `updatedAt` zmienia się też tutaj (@updatedAt), więc formularz otwarty przed zmianą
    // statusu dostanie przy zapisie konflikt zamiast po cichu nadpisać przepis.
    const { count } = await this.prisma.recipe.updateMany({
      where: { id, status: from },
      data: { status: to },
    });
    if (count === 0) throw changedMeanwhile();
  }

  async changeImage(id: RecipeId, from: string | undefined, to: string | undefined): Promise<void> {
    // Surowy SQL, bo `updateMany` Prismy ustawia `@updatedAt`, a to jest wersja formularza treści:
    // wgranie zdjęcia dawałoby konflikt przy zapisie formularza otwartego na tej samej stronie.
    const count = await this.prisma.$executeRaw`
      UPDATE "Recipe"
      SET "imageUrl" = ${to ?? null}::text
      WHERE "id" = ${id}::uuid
        AND "imageUrl" IS NOT DISTINCT FROM ${from ?? null}::text
        AND "status" <> 'ARCHIVED'::"RecipeStatus"
    `;
    if (count === 0) throw changedMeanwhile();
  }

  async delete(id: RecipeId, expectedStatus: RecipeStatus): Promise<void> {
    // Grupy, składniki i zamienniki usuwa kaskada; plany dni dostają recipeId = null.
    const { count } = await this.prisma.recipe.deleteMany({
      where: { id, status: expectedStatus },
    });
    if (count === 0) throw changedMeanwhile();
  }
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function changedMeanwhile(): ConflictError {
  return new ConflictError(
    "Przepis zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.",
  );
}
