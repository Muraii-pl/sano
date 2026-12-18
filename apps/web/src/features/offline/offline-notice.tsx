import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import { AppLink } from "@/features/navigation/app-link";
import { RetryButton } from "@/features/pwa/retry-button";

/**
 * „Brak połączenia” (ADR 009): bez danych offline na urządzeniu albo na ekranie, którego offline
 * nie ma (np. wybór przepisu, profil). Z danymi (ADR 011) jest też droga do planu offline.
 */
export function OfflineNotice({ hasOfflineData = false }: { hasOfflineData?: boolean }) {
  return (
    <>
      <NotebookHeader title="Brak połączenia" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        {hasOfflineData ? (
          <>
            <p className="mb-2">Ten ekran wymaga połączenia.</p>
            <p className="text-muted mb-6">
              Bez sieci zobaczysz plan dnia, przepisy z planu i listę zakupów z ostatniego
              połączenia.
            </p>
            <div className="flex flex-wrap gap-3">
              <AppLink href="/" className={buttonStyles({ variant: "secondary" })}>
                Plan dnia
              </AppLink>
              <RetryButton />
            </div>
          </>
        ) : (
          <>
            <p className="mb-2">Sano potrzebuje połączenia, żeby pokazać plan dnia i przepisy.</p>
            <p className="text-muted mb-6">
              Sprawdź, czy telefon ma internet i włączony Tailscale. Jeśli tak, serwer Sano może być
              wyłączony.
            </p>
            <RetryButton />
          </>
        )}
      </main>
    </>
  );
}
