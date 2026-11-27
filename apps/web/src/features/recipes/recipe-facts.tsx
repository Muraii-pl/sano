import type { RecipeDetailsDto } from "@sano/core";
import { formatKcal, formatMacro, formatMinutes } from "@sano/core/format";

/** Czasy przygotowania i makro na jedną porcję. Makro nie zależy od wybranej liczby porcji. */
export function RecipeFacts({ recipe }: { recipe: RecipeDetailsDto }) {
  const perServing = recipe.nutritionPerServing;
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
        <dl className="divide-line border-line grid grid-cols-4 divide-x border-y">
          <Fact label="Kalorie" value={formatKcal(perServing.kcal)} />
          <Fact label="Białko" value={formatMacro(perServing.protein)} />
          <Fact label="Tłuszcze" value={formatMacro(perServing.fat)} />
          <Fact label="Węglowodany" shortLabel="Węgle" value={formatMacro(perServing.carbs)} />
        </dl>
      </div>
    </section>
  );
}

function Fact({ label, shortLabel, value }: { label: string; shortLabel?: string; value: string }) {
  return (
    // Wartość nad etykietą wizualnie, ale w DOM etykieta pierwsza (dt przed dd).
    <div className="flex flex-col-reverse px-2 py-2 text-center">
      <dt className="text-muted text-sm">
        {shortLabel ? (
          <>
            <span aria-hidden="true">{shortLabel}</span>
            <span className="sr-only">{label}</span>
          </>
        ) : (
          label
        )}
      </dt>
      <dd className="font-display text-lg font-bold">{value}</dd>
    </div>
  );
}
