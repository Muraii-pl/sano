-- CreateTable
CREATE TABLE "ShoppingList" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "dates" DATE[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShoppingList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShoppingListRecipe" (
    "listId" UUID NOT NULL,
    "recipeId" UUID NOT NULL,
    "servings" INTEGER NOT NULL,

    CONSTRAINT "ShoppingListRecipe_pkey" PRIMARY KEY ("listId","recipeId")
);

-- CreateTable
CREATE TABLE "ShoppingListCheck" (
    "listId" UUID NOT NULL,
    "productId" UUID NOT NULL,

    CONSTRAINT "ShoppingListCheck_pkey" PRIMARY KEY ("listId","productId")
);

-- CreateTable
CREATE TABLE "ShoppingListShare" (
    "listId" UUID NOT NULL,
    "profileId" UUID NOT NULL,

    CONSTRAINT "ShoppingListShare_pkey" PRIMARY KEY ("listId","profileId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShoppingList_profileId_key" ON "ShoppingList"("profileId");

-- CreateIndex
CREATE INDEX "ShoppingListRecipe_recipeId_idx" ON "ShoppingListRecipe"("recipeId");

-- CreateIndex
CREATE INDEX "ShoppingListCheck_productId_idx" ON "ShoppingListCheck"("productId");

-- CreateIndex
CREATE INDEX "ShoppingListShare_profileId_idx" ON "ShoppingListShare"("profileId");

-- AddForeignKey
ALTER TABLE "ShoppingList" ADD CONSTRAINT "ShoppingList_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListRecipe" ADD CONSTRAINT "ShoppingListRecipe_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ShoppingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListRecipe" ADD CONSTRAINT "ShoppingListRecipe_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListCheck" ADD CONSTRAINT "ShoppingListCheck_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ShoppingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListCheck" ADD CONSTRAINT "ShoppingListCheck_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListShare" ADD CONSTRAINT "ShoppingListShare_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ShoppingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListShare" ADD CONSTRAINT "ShoppingListShare_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
