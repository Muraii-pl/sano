import { MAX_MEALS_PER_DAY } from "@sano/core";
import { formatDayLabel } from "@sano/core/format";
import { getWebCore } from "@sano/core/web";
import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { planContextOf } from "@/features/day-plan/plan-context";
import { resolveSelectedDay } from "@/features/day-plan/selected-day";
import { loadCurrentProfile } from "@/features/profile/current-profile";
import { RecipeChoice, mealLabel } from "@/features/recipe-choice/recipe-choice";

export const metadata: Metadata = { title: "Wybierz przepis" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(param: string | string[] | undefined): string | undefined {
  return Array.isArray(param) ? param[0] : param;
}

/**
 * Wybór przepisu dla posiłku N planu wybranego dnia (dzień z ciasteczka, nie z adresu, ADR 005).
 * `params` i `searchParams` to dane czasu żądania: czytamy je w <Suspense>.
 */
export default function MealRecipePage({ params, searchParams }: PageProps<"/posilek/[n]">) {
  return (
    <Suspense fallback={<ChoiceSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ n }, query]) => (
        <MealRecipeChoice position={n} params={query} />
      ))}
    </Suspense>
  );
}

async function MealRecipeChoice({ position, params }: { position: string; params: SearchParams }) {
  const n = Number(position);
  if (!Number.isInteger(n) || n < 1 || n > MAX_MEALS_PER_DAY) notFound();
  const profile = await loadCurrentProfile();
  if (!profile) redirect("/");
  const core = getWebCore();
  const { date, today } = await resolveSelectedDay();
  const [day, groups] = await Promise.all([
    core.day.get.execute({ profileId: profile.id, date }),
    core.recipeGroups.list.execute(),
  ]);
  const meal = day.meals.find((m) => m.position === n);
  if (!meal) notFound();
  // Grupa z adresu, jeśli istnieje; inaczej grupa posiłku (zawsze jest w szablonie, ale w
  // zapisanym dniu mogła zostać usunięta), a w ostateczności pierwsza grupa.
  const requested = first(params.grupa);
  const groupId =
    groups.find((g) => g.id === requested)?.id ??
    groups.find((g) => g.id === meal.groupId)?.id ??
    groups[0]?.id;
  const query = (first(params.szukaj) ?? "").trim().slice(0, 100);
  const recipes = groupId ? await core.recipes.list.execute({ groupId, query }) : [];
  return (
    <>
      <NotebookHeader
        title={meal.recipe ? "Zmień przepis" : "Wybierz przepis"}
        description={
          day.today ? mealLabel(meal) : `${mealLabel(meal)} · ${formatDayLabel(day.date, today)}`
        }
        before={
          <Link
            href="/"
            className="text-ink -ml-1 inline-flex min-h-11 items-center gap-1 self-start px-1 text-sm font-bold underline-offset-4 hover:underline"
          >
            <span aria-hidden="true">←</span>
            Plan dnia
          </Link>
        }
      />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        {groupId ? (
          <RecipeChoice
            plan={planContextOf(profile.id, day)}
            meal={meal}
            groups={groups}
            groupId={groupId}
            query={query}
            recipes={recipes}
          />
        ) : (
          <p>Nie ma jeszcze grup przepisów.</p>
        )}
      </main>
    </>
  );
}

function ChoiceSkeleton() {
  return (
    <main
      id={MAIN_CONTENT_ID}
      className="mx-auto w-full max-w-md flex-1 px-4 py-6"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Wczytywanie przepisów…</span>
      <div className="bg-ink-soft rounded-control h-96 animate-pulse" />
    </main>
  );
}
