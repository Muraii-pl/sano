import type { DayPlanDto, NutritionValues } from "@sano/core";
import { formatKcal, formatMacro, formatPercent } from "@sano/core/format";

type DaySummaryProps = Pick<
  DayPlanDto,
  "eaten" | "planned" | "dailyKcalGoal" | "eatenVsGoal" | "plannedVsGoal"
>;

/**
 * Podsumowanie dnia (P7, plan B): główna liczba to spożyte kcal na tle celu, pod nią zaplanowane
 * z komunikatem względem celu, niżej tabela makro spożyte / zaplanowane (stałe kolumny
 * z etykietami, lekcja UI). Porównania z celem liczy domena (`compareWithKcalGoal`), komponent
 * tylko je formatuje. Pasek ozdobny (`aria-hidden`), liczby są w tekście.
 */
export function DaySummary({
  eaten,
  planned,
  dailyKcalGoal,
  eatenVsGoal,
  plannedVsGoal,
}: DaySummaryProps) {
  const plannedMessage = {
    // Procent w dół / w górę: „zostało” ani „ponad cel” nigdy nie pokaże okrągłych 100%.
    UNDER: `Zostało ${formatKcal(-plannedVsGoal.difference)} do celu (${formatPercent(plannedVsGoal.ratio, "floor")}).`,
    MET: "Plan osiąga cel.",
    OVER: `Ponad cel o ${formatKcal(plannedVsGoal.difference)} (${formatPercent(plannedVsGoal.ratio, "ceil")} celu).`,
  }[plannedVsGoal.status];
  const over = plannedVsGoal.status === "OVER";
  return (
    <section aria-labelledby="day-summary" className="flex flex-col gap-3">
      <h2 id="day-summary" className="sr-only">
        Podsumowanie dnia
      </h2>
      <p className="flex items-baseline justify-between gap-3">
        <span>
          <span className="font-display text-2xl font-bold">{formatKcal(eaten.kcal)}</span>{" "}
          <span className="text-muted">spożyte</span>
        </span>
        <span className="text-muted text-sm">cel {formatKcal(dailyKcalGoal)}</span>
      </p>
      {/* Dwie warstwy: zaplanowane (jaśniej) i spożyte (pełny kolor), oba względem celu. */}
      <div aria-hidden="true" className="bg-ink-soft rounded-control relative h-2 overflow-hidden">
        <div
          className={`absolute inset-y-0 left-0 ${over ? "bg-margin/40" : "bg-ink/25"}`}
          style={{ width: `${Math.min(plannedVsGoal.ratio, 1) * 100}%` }}
        />
        <div
          className={`absolute inset-y-0 left-0 ${eatenVsGoal.status === "OVER" ? "bg-margin" : "bg-ink"}`}
          style={{ width: `${Math.min(eatenVsGoal.ratio, 1) * 100}%` }}
        />
      </div>
      <p className="text-sm">
        <span className="font-bold">Zaplanowane {formatKcal(planned.kcal)}.</span>{" "}
        <span className="text-muted">{plannedMessage}</span>
      </p>
      <MacroTable eaten={eaten} planned={planned} />
    </section>
  );
}

/** Makro dnia: wiersze Spożyte i Zaplanowane, kolumny jak w `NutritionFacts`. */
function MacroTable({ eaten, planned }: { eaten: NutritionValues; planned: NutritionValues }) {
  const row = (label: string, values: NutritionValues) => (
    <tr className="border-line border-t">
      <th scope="row" className="text-muted py-1.5 pr-2 text-left font-normal">
        {label}
      </th>
      <td className="py-1.5 text-right font-bold tabular-nums">{formatKcal(values.kcal)}</td>
      <td className="py-1.5 text-right tabular-nums">{formatMacro(values.protein)}</td>
      <td className="py-1.5 text-right tabular-nums">{formatMacro(values.fat)}</td>
      <td className="py-1.5 text-right tabular-nums">{formatMacro(values.carbs)}</td>
    </tr>
  );
  return (
    <table className="border-line w-full border-b text-sm">
      <caption className="sr-only">Makroskładniki dnia</caption>
      <thead>
        <tr className="text-muted text-xs">
          {/* Celowo pusta: nad kolumną z nazwami wierszy (Spożyte / Zaplanowane). */}
          <td />
          <th scope="col" className="pb-1 text-right font-normal">
            Kalorie
          </th>
          <th scope="col" className="pb-1 text-right font-normal">
            Białko
          </th>
          <th scope="col" className="pb-1 text-right font-normal">
            Tłuszcze
          </th>
          <th scope="col" className="pb-1 text-right font-normal">
            <span aria-hidden="true">Węgle</span>
            <span className="sr-only">Węglowodany</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {row("Spożyte", eaten)}
        {row("Zaplanowane", planned)}
      </tbody>
    </table>
  );
}
