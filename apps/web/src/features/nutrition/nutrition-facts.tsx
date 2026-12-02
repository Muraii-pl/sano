import type { NutritionValues } from "@sano/core";
import { formatKcal, formatMacro } from "@sano/core/format";

/**
 * Makro w stałych kolumnach z etykietami (Kalorie, Białko, Tłuszcze, Węglowodany), tak samo na
 * przepisie i w planie dnia (tasks/lessons.md, UI). Zaokrąglenia tylko w `@sano/core/format`.
 */
export function NutritionFacts({ nutrition }: { nutrition: NutritionValues }) {
  return (
    <dl className="divide-line border-line grid grid-cols-4 divide-x border-y">
      <Fact label="Kalorie" value={formatKcal(nutrition.kcal)} />
      <Fact label="Białko" value={formatMacro(nutrition.protein)} />
      <Fact label="Tłuszcze" value={formatMacro(nutrition.fat)} />
      <Fact label="Węglowodany" shortLabel="Węgle" value={formatMacro(nutrition.carbs)} />
    </dl>
  );
}

export function Fact({
  label,
  shortLabel,
  value,
}: {
  label: string;
  shortLabel?: string;
  value: string;
}) {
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
