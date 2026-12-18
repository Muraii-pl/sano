import { formatDayHeading } from "@sano/core/format";
import { getWebCore } from "@sano/core/web";
import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { Suspense } from "react";
import { selectDayAction } from "@/features/day-plan/actions";
import { OnlineDayPlan } from "@/features/day-plan/online-day-plan";
import { resolveSelectedDay } from "@/features/day-plan/selected-day";
import { WeekBar } from "@/features/day-plan/week-bar";
import { loadCurrentProfile } from "@/features/profile/current-profile";
import { ProfileChooser } from "@/features/profile/profile-chooser";

/**
 * Ekran startowy: tydzień pon–nd z wybranym dniem i plan tego dnia, albo wybór profilu (ADR 005).
 * Dzień z ciasteczka sesyjnego (domyślnie dziś), nie z adresu.
 */
export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const profile = await loadCurrentProfile();
  if (!profile) {
    return (
      <>
        <NotebookHeader title="Sano" description="Plan posiłków na cały tydzień" />
        <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
          <ProfileChooser />
        </main>
      </>
    );
  }
  const { date, today } = await resolveSelectedDay();
  const core = getWebCore();
  const [week, day] = await Promise.all([
    core.day.week.execute({ profileId: profile.id, date }),
    core.day.get.execute({ profileId: profile.id, date }),
  ]);
  const title = formatDayHeading(day.date, today);
  return (
    <>
      <NotebookHeader title={title} description={profile.name} />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-6"
      >
        <WeekBar week={week} selectDay={selectDayAction} />
        <OnlineDayPlan profile={profile} day={day} />
      </main>
    </>
  );
}

function PageSkeleton() {
  return (
    <main
      id={MAIN_CONTENT_ID}
      className="mx-auto w-full max-w-md flex-1 px-4 py-6"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Wczytywanie…</span>
      <div className="bg-ink-soft rounded-control h-64 animate-pulse" />
    </main>
  );
}
