-- DropIndex
DROP INDEX "RecipeIngredient_recipeId_productId_key";

-- AlterTable
ALTER TABLE "RecipeIngredient" ADD COLUMN     "sectionId" UUID;

-- CreateTable
CREATE TABLE "RecipeSection" (
    "id" UUID NOT NULL,
    "recipeId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "steps" TEXT[],

    CONSTRAINT "RecipeSection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecipeSection_recipeId_idx" ON "RecipeSection"("recipeId");

-- CreateIndex
CREATE UNIQUE INDEX "RecipeSection_id_recipeId_key" ON "RecipeSection"("id", "recipeId");

-- CreateIndex
CREATE INDEX "RecipeIngredient_sectionId_idx" ON "RecipeIngredient"("sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "RecipeIngredient_recipeId_sectionId_productId_key" ON "RecipeIngredient"("recipeId", "sectionId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "RecipeIngredient_main_part_product_key" ON "RecipeIngredient"("recipeId", "productId") WHERE ("sectionId" IS NULL);

-- AddForeignKey
ALTER TABLE "RecipeSection" ADD CONSTRAINT "RecipeSection_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_sectionId_recipeId_fkey" FOREIGN KEY ("sectionId", "recipeId") REFERENCES "RecipeSection"("id", "recipeId") ON DELETE CASCADE ON UPDATE CASCADE;

