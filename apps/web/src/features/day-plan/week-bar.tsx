import type { WeekDto } from "@sano/core";
import {
  formatDayOfMonth,
  formatDayTitle,
  formatKcal,
  formatKcalValue,
  formatWeekdayShort,
} from "@sano/core/format";
import { MAX_PLAN_DATE, MIN_PLAN_DATE } from "@sano/core/offline";
import { ArrowLeftIcon, ArrowRightIcon, buttonStyles } from "@sano/ui";
import { DatePicker } from "./date-picker";

/** Wybór dnia z pola `date` formularza: online Server Action, offline zmiana dnia w widoku. */
export type SelectDay = (formData: FormData) => void | Promise<void>;

/**
 * Pasek tygodnia pon–nd (planowanie na cały tydzień): wybrany dzień, dziś, zaplanowane kcal
 * i znacznik dni z przepisem; strzałki tydzień wcześniej / później, „Dziś” i kalendarz z dowolną
 * datą. Każdy przycisk to formularz z `selectDay` (online `selectDayAction`, działa też bez JS).
 * Widok wspólny dla online i offline (ADR 011).
 */
export function WeekBar({ week, selectDay }: { week: WeekDto; selectDay: SelectDay }) {
  return (
    <nav aria-label="Dzień planu" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <DayButton
          selectDay={selectDay}
          date={week.previousWeek}
          label="Poprzedni tydzień"
          className={arrow}
        >
          <ArrowLeftIcon />
        </DayButton>
        <div className="flex items-center gap-2">
          {week.selected !== week.today ? (
            <DayButton
              selectDay={selectDay}
              date={week.today}
              label="Wróć do dziś"
              className={buttonStyles({ variant: "secondary" })}
            >
              Dziś
            </DayButton>
          ) : null}
          <DatePicker
            action={selectDay}
            selected={week.selected}
            min={MIN_PLAN_DATE}
            max={MAX_PLAN_DATE}
          />
        </div>
        <DayButton
          selectDay={selectDay}
          date={week.nextWeek}
          label="Następny tydzień"
          className={arrow}
        >
          <ArrowRightIcon />
        </DayButton>
      </div>
      {/* -mx-2 i gap-0.5: na 360 px komórka dnia ma ≥ 44 px szerokości (cel dotyku). */}
      <ol className="-mx-2 grid grid-cols-7 gap-0.5">
        {week.days.map((day) => {
          const selected = day.date === week.selected;
          const isToday = day.date === week.today;
          // Opis dla czytnika dopisany do widocznego tekstu (nazwa zawiera to, co widać: WCAG 2.5.3).
          const description = [
            formatDayTitle(day.date),
            isToday ? "dziś" : null,
            day.hasRecipes ? `zaplanowane ${formatKcal(day.plannedKcal)}` : "bez przepisów",
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <li key={day.date}>
              <form action={selectDay}>
                <input type="hidden" name="date" value={day.date} />
                <button
                  type="submit"
                  aria-current={selected ? "date" : undefined}
                  className={`rounded-control flex min-h-16 w-full flex-col items-center justify-center gap-0.5 border px-0.5 py-1 text-center ${
                    selected
                      ? "border-ink bg-ink text-paper"
                      : day.hasRecipes
                        ? "border-ink bg-ink-soft text-graphite"
                        : "border-line text-graphite"
                  }`}
                >
                  <span className={`text-xs ${isToday ? "font-bold underline" : ""}`}>
                    {formatWeekdayShort(day.date)}
                  </span>
                  <span className="font-display text-lg leading-none font-bold">
                    {formatDayOfMonth(day.date)}
                  </span>
                  <span className="text-xs leading-tight tabular-nums">
                    {day.hasRecipes ? formatKcalValue(day.plannedKcal) : "–"}
                  </span>
                  <span className="sr-only">, {description}</span>
                </button>
              </form>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const arrow = buttonStyles({ variant: "secondary", size: "icon" });

function DayButton({
  selectDay,
  date,
  label,
  className,
  children,
}: {
  selectDay: SelectDay;
  date: string;
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <form action={selectDay}>
      <input type="hidden" name="date" value={date} />
      <button type="submit" aria-label={label} title={label} className={className}>
        {children}
      </button>
    </form>
  );
}
