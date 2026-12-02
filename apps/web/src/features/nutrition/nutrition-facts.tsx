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

/**
 * Kompaktowe makro bez kalorii (karta posiłku w planie dnia, gdzie kcal są osobno, większe).
 * Te same kolumny z etykietami co `NutritionFacts`, tylko mniejsze.
 */
export function MacroFacts({ nutrition }: { nutrition: NutritionValues }) {
  return (
    <dl className="divide-line border-line grid grid-cols-3 divide-x border-y">
      <Fact size="sm" label="Białko" value={formatMacro(nutrition.protein)} />
      <Fact size="sm" label="Tłuszcze" value={formatMacro(nutrition.fat)} />
      <Fact size="sm" label="Węglowodany" shortLabel="Węgle" value={formatMacro(nutrition.carbs)} />
    </dl>
  );
}

export function Fact({
  label,
  shortLabel,
  value,
  size = "md",
}: {
  label: string;
  shortLabel?: string;
  value: string;
  size?: "md" | "sm";
}) {
  return (
    // Wartość nad etykietą wizualnie, ale w DOM etykieta pierwsza (dt przed dd).
    <div
      className={`flex flex-col-reverse text-center ${size === "sm" ? "px-1 py-1" : "px-2 py-2"}`}
    >
      <dt className={`text-muted ${size === "sm" ? "text-xs" : "text-sm"}`}>
        {shortLabel ? (
          <>
            <span aria-hidden="true">{shortLabel}</span>
            <span className="sr-only">{label}</span>
          </>
        ) : (
          label
        )}
      </dt>
      <dd className={`font-display font-bold ${size === "sm" ? "text-base" : "text-lg"}`}>
        {value}
      </dd>
    </div>
  );
}
