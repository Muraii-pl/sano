"use client";

import { Button, buttonStyles } from "@sano/ui";
import { useSyncExternalStore } from "react";
import { clearSyncProblems, useSyncProblems } from "./sync-problems";

/**
 * Zmiany offline profilu, których serwer nie zapisał (ADR 011 P9), aż użytkownik je zamknie.
 * Zostają w `localStorage`, więc pokażą się też po przeładowaniu. `sticky` zamiast `fixed`:
 * panel stoi w przepływie strony za treścią, więc trzyma się nad dolnym menu, ale po przewinięciu
 * na koniec niczego nie zasłania.
 */
export function SyncProblems({ profileId }: { profileId: string }) {
  const problems = useSyncProblems().filter((p) => p.profileId === profileId);
  if (problems.length === 0) return null;
  return (
    <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 px-4 pb-2">
      <section
        role="alert"
        aria-labelledby="sync-problems"
        className="border-margin bg-sheet rounded-control mx-auto flex max-w-md flex-col gap-2 border-2 p-3"
      >
        <h2 id="sync-problems" className="font-bold">
          Zmiany offline
        </h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {problems.map((problem, index) => (
            // Indeks jako klucz: ta sama zmiana mogła nie przejść dwa razy (ten sam tekst).
            <li key={index}>{problem.message}</li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => clearSyncProblems(profileId)}
          className={buttonStyles({ variant: "secondary", className: "self-end" })}
        >
          Rozumiem
        </button>
      </section>
    </div>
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
 * Sieć zniknęła na otwartej stronie (ADR 011 P13): przyciski online i tak by nie zapisały, więc
 * pasek proponuje widok offline. Przeładowanie bez sieci daje stronę offline z service workera.
 * Serwer wyłączony przy działającej sieci tego zdarzenia nie daje: wtedy błąd akcji obsługuje
 * `app/(app)/error.tsx`.
 */
export function ConnectionLost() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div role="alert" className="bg-ink text-paper fixed inset-x-0 top-0 z-30">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-2">
        <p className="text-sm font-bold">Brak połączenia.</p>
        <Button type="button" variant="secondary" onClick={() => window.location.reload()}>
          Przejdź do trybu offline
        </Button>
      </div>
    </div>
  );
}
