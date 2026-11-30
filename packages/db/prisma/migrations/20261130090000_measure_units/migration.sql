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

-- Dane: różne nazwy istniejących miar → słownik. Nazwy przycięte i bez rozróżniania wielkości
-- liter („Łyżka”, „łyżka ” → jedna pozycja), jak reguła unikalności słownika w aplikacji.
-- Zostaje forma małymi literami, jeśli taka jest (np. „łyżka”), inaczej pierwsza alfabetycznie.
-- Jeśli jeden produkt miał obie formy, migracja przerwie się na unikalności (produkt, miara):
-- takie dane trzeba najpierw poprawić ręcznie.
INSERT INTO "MeasureUnit" ("id", "name")
SELECT gen_random_uuid(), "name"
FROM (
  SELECT DISTINCT ON (lower(btrim("name"))) btrim("name") AS "name"
  FROM "HouseholdMeasure"
  ORDER BY lower(btrim("name")), btrim("name") <> lower(btrim("name")), btrim("name")
) AS names;

-- AlterTable: najpierw kolumna z wartościami, potem NOT NULL.
ALTER TABLE "HouseholdMeasure" ADD COLUMN "unitId" UUID;
UPDATE "HouseholdMeasure" AS m SET "unitId" = u."id"
FROM "MeasureUnit" AS u
WHERE lower(u."name") = lower(btrim(m."name"));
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
