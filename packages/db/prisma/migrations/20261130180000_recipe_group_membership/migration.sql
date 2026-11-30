-- Grupy przepisów jako etykiety: przepis może mieć wiele grup, grupy bez ustawianej kolejności
-- (decyzja 2026-11-30, cofa `recipe_group_position`). Napisana ręcznie, żeby przenieść przypisania
-- z `Recipe.groupId` do tabeli łączącej przed usunięciem kolumny.

-- CreateTable
CREATE TABLE "RecipeGroupMember" (
    "recipeId" UUID NOT NULL,
    "groupId" UUID NOT NULL,

    CONSTRAINT "RecipeGroupMember_pkey" PRIMARY KEY ("recipeId","groupId")
);

-- Dane: obecna grupa każdego przepisu → przypisanie.
INSERT INTO "RecipeGroupMember" ("recipeId", "groupId") SELECT "id", "groupId" FROM "Recipe";

-- CreateIndex
CREATE INDEX "RecipeGroupMember_groupId_idx" ON "RecipeGroupMember"("groupId");

-- AddForeignKey
ALTER TABLE "RecipeGroupMember" ADD CONSTRAINT "RecipeGroupMember_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeGroupMember" ADD CONSTRAINT "RecipeGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "RecipeGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- DropForeignKey
ALTER TABLE "Recipe" DROP CONSTRAINT "Recipe_groupId_fkey";

-- DropIndex
DROP INDEX "Recipe_groupId_idx";

-- AlterTable
ALTER TABLE "Recipe" DROP COLUMN "groupId";

-- DropIndex
DROP INDEX "RecipeGroup_position_idx";

-- AlterTable
ALTER TABLE "RecipeGroup" DROP COLUMN "position";
