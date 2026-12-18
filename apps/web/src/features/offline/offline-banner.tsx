"use client";

import { formatCount, formatDateTimeShort } from "@sano/core/format";

/** Id podpowiedzi „dostępne po połączeniu” dla nieaktywnych przycisków widoku offline. */
export const OFFLINE_HINT_ID = "offline-hint";

/**
 * Pasek nad widokiem offline (ADR 011): że to dane bez połączenia, z kiedy są i ile zmian czeka na
 * wysłanie. „Spróbuj ponownie” wczytuje bieżący adres z sieci (z połączeniem otworzy się zwykła
 * strona, a ta wyśle kolejkę).
 */
export function OfflineBanner({
  fetchedAt,
  pendingChanges,
}: {
  fetchedAt: string;
  /** Zmiany w kolejce, które czekają na połączenie. */
  pendingChanges: number;
}) {
  return (
    <div className="bg-ink text-paper">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-1">
        <div className="text-sm">
          <p className="font-bold">
            Bez połączenia · dane z{" "}
            <span className="whitespace-nowrap">{formatDateTimeShort(fetchedAt)}</span>
          </p>
          <p id={OFFLINE_HINT_ID}>
            Offline oznaczysz posiłki i odhaczysz zakupy. Resztę zmienisz po połączeniu.
          </p>
          {/* Region zawsze w DOM: czytnik ogłasza zmianę liczby, nie pojawienie się elementu. */}
          <p role="status">
            {pendingChanges > 0
              ? `Do wysłania: ${formatCount(pendingChanges, { one: "zmiana", few: "zmiany", many: "zmian" })}.`
              : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 shrink-0 text-sm font-bold underline underline-offset-4"
        >
          Spróbuj ponownie
        </button>
      </div>
    </div>
  );
}
