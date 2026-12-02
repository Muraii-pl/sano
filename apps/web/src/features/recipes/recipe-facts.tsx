import type { RecipeDetailsDto } from "@sano/core";
import { formatMinutes } from "@sano/core/format";
import { Fact, NutritionFacts } from "@/features/nutrition/nutrition-facts";

/** Czasy przygotowania i makro na jedną porcję. Makro nie zależy od wybranej liczby porcji. */
export function RecipeFacts({ recipe }: { recipe: RecipeDetailsDto }) {
  return (
    <section aria-labelledby="recipe-facts" className="flex flex-col gap-4">
      <h2 id="recipe-facts" className="sr-only">
        Czas i wartości odżywcze
      </h2>
      <dl className="divide-line border-line grid grid-cols-2 divide-x border-y">
        <Fact label="Przygotowanie" value={formatMinutes(recipe.prepTimeMinutes)} />
        <Fact label="Łączny czas" value={formatMinutes(recipe.totalTimeMinutes)} />
      </dl>
      <div>
        <p className="text-muted mb-1 text-sm">Na jedną porcję:</p>
        <NutritionFacts nutrition={recipe.nutritionPerServing} />
      </div>
    </section>
  );
}
