"use client";

import { Button, MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Błąd na ekranie z grupy `(app)`. Najczęściej to zerwane połączenie w trakcie akcji (ADR 011
 * P13): telefon bez sieci albo serwer za `tailscale serve` wyłączony (odpowiedź pośrednika zamiast
 * odpowiedzi akcji). Wtedy propozycja trybu offline: przeładowanie, a bez serwera service worker
 * poda widok offline. Inny błąd: „Spróbuj ponownie” renderuje ekran od nowa.
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const connection = !online || isConnectionError(error);
  return (
    <>
      <NotebookHeader title={connection ? "Brak połączenia" : "Coś poszło nie tak"} />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <p className="mb-6">
          {connection
            ? "Nie udało się połączyć z Sano, więc zmiana mogła się nie zapisać. Bez połączenia zobaczysz dane z ostatniej wizyty i oznaczysz posiłki albo zakupy, a zmiany wyślą się później."
            : "Ten ekran nie wczytał się poprawnie."}
        </p>
        <div className="flex flex-wrap gap-3">
          {connection ? (
            <Button type="button" onClick={() => window.location.reload()}>
              Przejdź do trybu offline
            </Button>
          ) : null}
          <Button type="button" variant={connection ? "secondary" : "primary"} onClick={retry}>
            Spróbuj ponownie
          </Button>
        </div>
      </main>
    </>
  );
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Błąd sieci z `fetch` (komunikaty Chrome, Safari i Firefoksa) albo odpowiedź, która nie pochodzi
 * od Next (pośrednik bez serwera). Inne `TypeError` to błędy w kodzie, nie połączenie.
 */
function isConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /failed to fetch|load failed|networkerror|network error|unexpected response/i.test(
    error.message,
  );
}
