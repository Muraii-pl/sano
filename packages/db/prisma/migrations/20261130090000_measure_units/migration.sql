-- Słownik miar domowych. Napisana ręcznie (nie przez `migrate dev`), żeby nie zgubić danych:
-- nazwy istniejących miar trafiają do słownika, a miary produktów dostają powiązanie po nazwie.
-- Id miar produktów się nie zmieniają, więc przepisy (measureId) zachowują powiązania.

-- CreateTable
CREATE TABLE "MeasureUnit" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "MeasureUnit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MeasureUnit_name_key" ON "MeasureUnit"("name");

-- Dane: różne nazwy istniejących miar → słownik.
INSERT INTO "MeasureUnit" ("id", "name")
SELECT gen_random_uuid(), "name" FROM (SELECT DISTINCT "name" FROM "HouseholdMeasure") AS names;

-- AlterTable: najpierw kolumna z wartościami, potem NOT NULL.
ALTER TABLE "HouseholdMeasure" ADD COLUMN "unitId" UUID;
UPDATE "HouseholdMeasure" AS m SET "unitId" = u."id" FROM "MeasureUnit" AS u WHERE u."name" = m."name";
ALTER TABLE "HouseholdMeasure" ALTER COLUMN "unitId" SET NOT NULL;

-- DropIndex
DROP INDEX "HouseholdMeasure_productId_name_key";

-- AlterTable
ALTER TABLE "HouseholdMeasure" DROP COLUMN "name";

-- CreateIndex
CREATE INDEX "HouseholdMeasure_unitId_idx" ON "HouseholdMeasure"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "HouseholdMeasure_productId_unitId_key" ON "HouseholdMeasure"("productId", "unitId");

-- AddForeignKey
ALTER TABLE "HouseholdMeasure" ADD CONSTRAINT "HouseholdMeasure_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "MeasureUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
