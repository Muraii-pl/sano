-- Kolejność grup przepisów. Napisana ręcznie (jak `measure_units`), bo nowa wymagana kolumna
-- w tabeli z danymi: najpierw wartości, potem NOT NULL.
-- Istniejące grupy dostają kolejność alfabetyczną (0, 1, 2…); admin zmieni ją przyciskami ↑/↓.

-- AlterTable
ALTER TABLE "RecipeGroup" ADD COLUMN "position" INTEGER;
UPDATE "RecipeGroup" AS g SET "position" = ordered.rn - 1
FROM (SELECT "id", row_number() OVER (ORDER BY "name") AS rn FROM "RecipeGroup") AS ordered
WHERE ordered."id" = g."id";
ALTER TABLE "RecipeGroup" ALTER COLUMN "position" SET NOT NULL;

-- CreateIndex
CREATE INDEX "RecipeGroup_position_idx" ON "RecipeGroup"("position");
