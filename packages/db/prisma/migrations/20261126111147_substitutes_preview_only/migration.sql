/*
  Warnings:

  - You are about to drop the `MealSubstitution` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "MealSubstitution" DROP CONSTRAINT "MealSubstitution_mealSlotId_fkey";

-- DropForeignKey
ALTER TABLE "MealSubstitution" DROP CONSTRAINT "MealSubstitution_recipeIngredientId_fkey";

-- DropForeignKey
ALTER TABLE "MealSubstitution" DROP CONSTRAINT "MealSubstitution_substituteId_fkey";

-- AlterTable
ALTER TABLE "IngredientSubstitute" ADD COLUMN     "measureId" UUID;

-- DropTable
DROP TABLE "MealSubstitution";

-- AddForeignKey
ALTER TABLE "IngredientSubstitute" ADD CONSTRAINT "IngredientSubstitute_measureId_fkey" FOREIGN KEY ("measureId") REFERENCES "HouseholdMeasure"("id") ON DELETE SET NULL ON UPDATE CASCADE;
