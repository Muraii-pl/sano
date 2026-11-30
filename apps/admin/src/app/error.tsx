"use client";

import { Button, MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import Link from "next/link";
import { useEffect } from "react";

/**
 * Nieoczekiwany błąd (awaria bazy, błąd programu). Złe dane z formularzy tu nie trafiają:
 * Server Actions zwracają je jako stan formularza (`toFormError`).
 */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <NotebookHeader title="Coś poszło nie tak" width="wide" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <p className="mb-6">
          Nie udało się wykonać operacji. Spróbuj jeszcze raz; jeśli błąd wraca, sprawdź logi
          serwera.
        </p>
        <div className="flex gap-3">
          <Button onClick={() => retry()}>Spróbuj ponownie</Button>
          <Link href="/produkty" className={buttonStyles({ variant: "secondary" })}>
            Wróć do produktów
          </Link>
        </div>
      </main>
    </>
  );
}
