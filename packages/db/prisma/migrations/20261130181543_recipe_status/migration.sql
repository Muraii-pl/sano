-- CreateEnum
CREATE TYPE "RecipeStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "Recipe" ADD COLUMN     "status" "RecipeStatus" NOT NULL DEFAULT 'DRAFT';

-- Istniejące przepisy są już widoczne w aplikacji, więc nie mogą stać się szkicami.
-- Nowe przepisy (po tej migracji) zaczynają jako DRAFT.
UPDATE "Recipe" SET "status" = 'PUBLISHED';
