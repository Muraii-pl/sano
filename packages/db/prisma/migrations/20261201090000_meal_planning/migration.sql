-- Profile, szablon posiłków i plan dnia per profil (ADR 005).
-- Wymagane kolumny bez wartości domyślnych: DayPlan i MealSlot nie mają danych (seed je czyścił),
-- więc migracja nie przenosi planów. Spójność pory z rodzajem (timeKind) pilnuje domena (MealTime).

-- CreateEnum
CREATE TYPE "MealTimeKind" AS ENUM ('ANY', 'AT', 'RANGE');

-- CreateEnum
CREATE TYPE "MealState" AS ENUM ('PLANNED', 'EATEN', 'SKIPPED');

-- DropIndex
DROP INDEX "DayPlan_date_key";

-- AlterTable
ALTER TABLE "DayPlan" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "profileId" UUID NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "MealSlot" ADD COLUMN     "groupId" UUID,
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "state" "MealState" NOT NULL DEFAULT 'PLANNED',
ADD COLUMN     "timeFrom" INTEGER,
ADD COLUMN     "timeKind" "MealTimeKind" NOT NULL,
ADD COLUMN     "timeTo" INTEGER;

-- CreateTable
CREATE TABLE "Profile" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "dailyKcalGoal" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileMeal" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "timeKind" "MealTimeKind" NOT NULL,
    "timeFrom" INTEGER,
    "timeTo" INTEGER,
    "groupId" UUID NOT NULL,

    CONSTRAINT "ProfileMeal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Profile_name_key" ON "Profile"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileMeal_profileId_position_key" ON "ProfileMeal"("profileId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "DayPlan_profileId_date_key" ON "DayPlan"("profileId", "date");

-- AddForeignKey
ALTER TABLE "ProfileMeal" ADD CONSTRAINT "ProfileMeal_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileMeal" ADD CONSTRAINT "ProfileMeal_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "RecipeGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlan" ADD CONSTRAINT "DayPlan_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealSlot" ADD CONSTRAINT "MealSlot_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "RecipeGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

