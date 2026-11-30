import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsPanel } from "@/features/settings/settings-panel";

export const metadata: Metadata = { title: "Ustawienia" };

export default function SettingsPage() {
  return (
    <>
      <NotebookHeader
        title="Ustawienia"
        description="Wartości zapisane w bazie, wspólne dla całej aplikacji."
        width="wide"
      />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Suspense
          fallback={
            <div
              aria-busy="true"
              className="bg-ink-soft rounded-control h-40 max-w-xl animate-pulse"
            />
          }
        >
          <SettingsPanel />
        </Suspense>
      </main>
    </>
  );
}
