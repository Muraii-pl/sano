import { getWebCore } from "@sano/core/web";
import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { APP_VERSION } from "@/features/app-version/app-version";
import { forgetProfileAction } from "@/features/profile/actions";
import { loadCurrentProfile } from "@/features/profile/current-profile";
import { PROFILE_FORM_LIMITS } from "@/features/profile/form-limits";
import { ProfileChooser } from "@/features/profile/profile-chooser";
import { ProfileForm } from "@/features/profile/profile-form";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilePage() {
  return (
    <>
      <NotebookHeader title="Profil" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              className="bg-ink-soft rounded-control h-96 animate-pulse"
            >
              <span className="sr-only">Wczytywanie profilu…</span>
            </div>
          }
        >
          <CurrentProfile />
        </Suspense>
        <p className="text-muted mt-10 text-center text-xs">
          <span translate="no">Sano</span> <span className="sr-only">wersja </span>
          <span aria-hidden="true">v</span>
          {APP_VERSION}
        </p>
      </main>
    </>
  );
}

async function CurrentProfile() {
  const profile = await loadCurrentProfile();
  if (!profile) return <ProfileChooser />;
  const groups = await getWebCore().recipeGroups.list.execute();
  return (
    <div className="flex flex-col gap-8">
      <ProfileForm profile={profile} groups={groups} limits={PROFILE_FORM_LIMITS} />
      <section
        aria-labelledby="switch-profile"
        className="border-line flex flex-col gap-2 border-t pt-6"
      >
        <h2 id="switch-profile" className="text-lg font-bold">
          Inny domownik?
        </h2>
        <p className="text-muted text-sm">
          Wybierz inny profil albo utwórz nowy. Plan tego profilu zostaje.
        </p>
        <form action={forgetProfileAction}>
          <button type="submit" className={buttonStyles({ variant: "secondary" })}>
            Zmień profil
          </button>
        </form>
      </section>
    </div>
  );
}
