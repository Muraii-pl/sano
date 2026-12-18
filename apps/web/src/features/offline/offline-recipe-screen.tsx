"use client";

import type { OfflineSnapshotDto } from "@sano/core";
import { offlineRecipeDetails } from "@sano/core/offline";
import { RecipeView } from "@/features/recipes/recipe-view";
import { parseServings } from "@/features/recipes/servings-param";
import { OfflineNotice } from "./offline-notice";

/**
 * Przepis offline: ten sam widok co online, porcje z `?porcje=` przelicza domena w przeglądarce
 * (ADR 011, P6). Przepisu spoza planu i list zakupów nie ma w migawce.
 */
export function OfflineRecipeScreen({
  snapshot,
  recipeId,
  servingsParam,
}: {
  snapshot: OfflineSnapshotDto;
  recipeId: string;
  servingsParam: string | null;
}) {
  const data = snapshot.recipes.find((r) => r.recipe.id === recipeId);
  if (!data) return <OfflineNotice hasOfflineData />;
  return <RecipeView recipe={offlineRecipeDetails(data, parseServings(servingsParam))} />;
}
