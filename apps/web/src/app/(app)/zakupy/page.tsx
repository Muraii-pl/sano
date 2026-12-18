import { getWebCore } from "@sano/core/web";
import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { Suspense } from "react";
import { resolveSelectedDay } from "@/features/day-plan/selected-day";
import { loadCurrentProfile } from "@/features/profile/current-profile";
import { ProfileChooser } from "@/features/profile/profile-chooser";
import { LiveRefresh } from "@/features/shopping-list/live-refresh";
import { TabOriginProvider } from "@/features/shopping-list/tab-origin";
import { DaysForm } from "@/features/shopping-list/shopping-forms";
import { OnlineShoppingList } from "@/features/shopping-list/online-shopping-list";

/**
 * Lista zakupów z planu (decyzje 2026-12-14): własna lista profilu i listy udostępnione mu przez
 * innych. Pozycje liczy core z planu przy każdym odczycie; zmiany innych osób przychodzą na żywo
 * (`LiveRefresh`, SSE). Opcje dni liczą się od dnia wybranego w planie (zwykle dziś).
 */
export default function ShoppingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Shopping />
    </Suspense>
  );
}

async function Shopping() {
  const profile = await loadCurrentProfile();
  if (!profile) {
    return (
      <>
        <NotebookHeader title="Zakupy" description="Lista zakupów z planu posiłków" />
        <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
          <ProfileChooser />
        </main>
      </>
    );
  }
  const { date } = await resolveSelectedDay();
  const data = await getWebCore().shopping.get.execute({ profileId: profile.id, date });
  return (
    <>
      <NotebookHeader title="Zakupy" description={profile.name} />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-md flex-1 flex-col gap-10 px-4 py-6"
      >
        <TabOriginProvider>
          <LiveRefresh />
          {data.own ? (
            // Klucz z id listy: po „Nowa lista” formularze i rozwinięte sekcje wracają do stanu
            // początkowego zamiast zostawać ze starym wyborem.
            <OnlineShoppingList
              key={data.own.id}
              list={data.own}
              days={data.days}
              otherProfiles={data.otherProfiles}
            />
          ) : (
            <section aria-labelledby="new-list" className="flex flex-col gap-4">
              <h2 id="new-list" className="text-lg font-bold">
                Nowa lista zakupów
              </h2>
              <p>
                Wybierz dni planu. Lista zsumuje składniki zaplanowanych posiłków (1 porcja na
                posiłek), a porcje każdego przepisu zmienisz potem.
              </p>
              <DaysForm mode="create" days={data.days} />
            </section>
          )}
          {data.shared.map((list) => (
            <OnlineShoppingList
              key={list.id}
              list={list}
              days={data.days}
              otherProfiles={data.otherProfiles}
            />
          ))}
        </TabOriginProvider>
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
