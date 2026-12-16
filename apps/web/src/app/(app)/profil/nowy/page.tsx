import { getWebCore } from "@sano/core/web";
import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PROFILE_FORM_LIMITS } from "@/features/profile/form-limits";
import { ProfileForm } from "@/features/profile/profile-form";

export const metadata: Metadata = { title: "Nowy profil" };

export default function NewProfilePage() {
  return (
    <>
      <NotebookHeader
        title="Nowy profil"
        description="Nazwa, cel kcal i posiłki w ciągu dnia."
        before={
          <Link
            href="/"
            className="text-ink -ml-1 inline-flex min-h-11 items-center gap-1 self-start px-1 text-sm font-bold underline-offset-4 hover:underline"
          >
            <span aria-hidden="true">←</span>
            Wybór profilu
          </Link>
        }
      />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              className="bg-ink-soft rounded-control h-96 animate-pulse"
            >
              <span className="sr-only">Wczytywanie formularza…</span>
            </div>
          }
        >
          <NewProfileForm />
        </Suspense>
      </main>
    </>
  );
}

async function NewProfileForm() {
  await connection();
  const groups = await getWebCore().recipeGroups.list.execute();
  return <ProfileForm groups={groups} limits={PROFILE_FORM_LIMITS} />;
}
