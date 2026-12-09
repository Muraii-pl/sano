import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import type { Metadata } from "next";
import { RetryButton } from "@/features/pwa/retry-button";

export const metadata: Metadata = { title: "Brak połączenia" };

/**
 * Strona „Brak połączenia” (ADR 009). Service worker zapisuje ją przy instalacji i podaje zamiast
 * strony, której nie da się pobrać bez sieci. Musi być w pełni statyczna: bez bazy, ciasteczek
 * i `connection()`, bo jej HTML trafia do cache raz na wersję aplikacji.
 */
export default function OfflinePage() {
  return (
    <>
      <NotebookHeader title="Brak połączenia" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <p className="mb-2">Sano potrzebuje połączenia, żeby pokazać plan dnia i przepisy.</p>
        <p className="text-muted mb-6">
          Sprawdź, czy telefon ma internet i włączony Tailscale. Jeśli tak, serwer Sano może być
          wyłączony.
        </p>
        <RetryButton />
      </main>
    </>
  );
}
