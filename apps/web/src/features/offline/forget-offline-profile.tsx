"use client";

import { useEffect } from "react";
import { forgetOfflineProfile, offlineProfileId } from "./offline-profile";
import { deleteSnapshot } from "./store";

/**
 * Strona bez profilu (np. po „Zmień profil”, P10): widok offline nie pokazuje już danych
 * poprzedniego profilu, a jego migawka znika z urządzenia. Kolejka zostaje: niewysłane zmiany
 * pójdą na serwer, gdy ten profil znów zostanie wybrany (wysyłka bierze profil z ciasteczka).
 */
export function ForgetOfflineProfile() {
  useEffect(() => {
    const previous = offlineProfileId();
    forgetOfflineProfile();
    if (previous) {
      deleteSnapshot(previous).catch((error: unknown) =>
        console.warn("Nie udało się usunąć danych trybu offline", error),
      );
    }
  }, []);
  return null;
}
