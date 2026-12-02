import type { DayPlanDto, NutritionValues } from "@sano/core";
import { formatKcal, formatPercent } from "@sano/core/format";

interface DaySummaryProps {
  planned: NutritionValues;
  goal: number;
  /** Porównanie z celem z domeny (`compareWithKcalGoal`): bez liczenia w komponencie. */
  vsGoal: DayPlanDto["plannedVsGoal"];
}

/**
 * Zaplanowane kcal na tle celu profilu. Pełne podsumowanie (spożyte, makro) w części B.
 * Pasek ozdobny (`aria-hidden`), liczby są w tekście.
 */
export function DaySummary({ planned, goal, vsGoal }: DaySummaryProps) {
  const message = {
    // Procent w dół / w górę: „zostało” ani „ponad cel” nigdy nie pokaże okrągłych 100%.
    UNDER: `Zostało ${formatKcal(-vsGoal.difference)} do celu (${formatPercent(vsGoal.ratio, "floor")}).`,
    MET: "Cel osiągnięty.",
    OVER: `Ponad cel o ${formatKcal(vsGoal.difference)} (${formatPercent(vsGoal.ratio, "ceil")} celu).`,
  }[vsGoal.status];
  return (
    <section aria-labelledby="day-summary" className="flex flex-col gap-2">
      <h2 id="day-summary" className="sr-only">
        Podsumowanie dnia
      </h2>
      <p className="flex items-baseline justify-between gap-3">
        <span>
          <span className="font-display text-2xl font-bold">{formatKcal(planned.kcal)}</span>{" "}
          <span className="text-muted">zaplanowane</span>
        </span>
        <span className="text-muted text-sm">cel {formatKcal(goal)}</span>
      </p>
      <div aria-hidden="true" className="bg-ink-soft rounded-control h-2 overflow-hidden">
        <div
          className={`h-full ${vsGoal.status === "OVER" ? "bg-margin" : "bg-ink"}`}
          style={{ width: `${Math.min(vsGoal.ratio, 1) * 100}%` }}
        />
      </div>
      <p className="text-muted text-sm">{message}</p>
    </section>
  );
}
