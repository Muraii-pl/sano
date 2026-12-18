"use client";

import { OFFLINE_SCHEMA_VERSION, type OfflineSnapshotDto } from "@sano/core/offline";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";
import { rememberOfflineProfile } from "./offline-profile";
import { readSnapshot, writeSnapshot } from "./store";
import { OFFLINE_REQUEST_TIMEOUT_MS, syncOutbox } from "./sync";

/** Bez zmian na ekranie migawka odświeża się najwyżej co tyle (wejście na stronę, powrót karty). */
const MAX_AGE_MS = 5 * 60_000;
/** Seria odświeżeń (np. szybkie odhaczanie) daje jedno pobranie. */
const DEBOUNCE_MS = 1_000;

interface SnapshotRefresherProps {
  profileId: string;
  /**
   * Chwila renderu layoutu na serwerze. Zmienia się tylko po `refresh()`/`redirect()` z akcji albo
   * `router.refresh()` (np. `LiveRefresh`), czyli gdy dane na ekranie się zmieniły, a nie przy
   * zwykłej nawigacji: wtedy migawka pobiera się od razu, bez limitu wieku.
   */
  renderedAt: number;
}

/**
 * Tryb offline na zwykłej stronie (ADR 011): najpierw wysyła kolejkę zmian zrobionych offline
 * (po zapisie odświeża stronę, a nowy render pobiera świeżą migawkę), potem pobiera w tle migawkę
 * (`GET /offline/dane`) i zapisuje ją w IndexedDB: po wejściu na stronę z profilem (jeśli zapisana
 * jest starsza niż 5 min), po powrocie do karty i sieci (tak samo) i od razu po zmianie danych na
 * ekranie. Błędy (brak sieci, serwer, pełna pamięć) tylko loguje: tryb offline to dodatek i nie
 * może przeszkadzać stronie.
 */
export function SnapshotRefresher({ profileId, renderedAt }: SnapshotRefresherProps) {
  const router = useRouter();
  const inFlight = useRef(false);
  const pendingForce = useRef(false);
  const firstRender = useRef(renderedAt);

  /** Jedno przejście: wysyłka kolejki, potem migawka (bez `force` tylko starsza niż 5 min). */
  const refreshOnce = async (force: boolean) => {
    const synced = await syncOutbox(profileId);
    if (synced.status === "done" && synced.sent > 0) {
      router.refresh(); // dane z kolejki na ekranie; nowy `renderedAt` pobierze migawkę
      return;
    }
    if (synced.status === "offline") return; // serwer nieosiągalny: migawki też nie pobierzemy
    if (!force) {
      const stored = await readSnapshot(profileId);
      const fresh = Date.now() - Date.parse(stored?.fetchedAt ?? "") < MAX_AGE_MS;
      if (stored && !stored.staleAt && fresh) return;
    }
    const requestedAt = new Date().toISOString();
    const response = await fetch("/offline/dane", {
      cache: "no-store",
      signal: AbortSignal.timeout(OFFLINE_REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return; // 401: profil zniknął; strona i tak pokaże wybór profilu
    const snapshot = (await response.json()) as OfflineSnapshotDto;
    // Migawka innego profilu (ciasteczko zmienione w innej karcie) albo innego formatu: nie zapisuj.
    if (snapshot.profileId !== profileId || snapshot.schemaVersion !== OFFLINE_SCHEMA_VERSION) {
      return;
    }
    if (await writeSnapshot(snapshot, requestedAt)) void navigator.storage?.persist?.();
  };

  const refresh = useEffectEvent(async (force: boolean) => {
    // Wymuszone pobranie w trakcie innego nie przepada: zmiana danych po starcie trwającego
    // pobrania nie byłaby w migawce, a ta ze świeżym `fetchedAt` czekałaby 5 min.
    if (inFlight.current) {
      if (force) pendingForce.current = true;
      return;
    }
    if (!navigator.onLine) return;
    inFlight.current = true;
    try {
      let again = force;
      do {
        pendingForce.current = false;
        await refreshOnce(again);
        again = true;
      } while (pendingForce.current);
    } catch (error) {
      console.warn("Nie udało się zapisać danych do trybu offline", error);
    } finally {
      inFlight.current = false;
    }
  });

  useEffect(() => rememberOfflineProfile(profileId), [profileId]);

  useEffect(() => {
    // Pierwszy render: limit wieku. Każdy następny (zmiana danych): od razu, po krótkiej przerwie.
    const force = renderedAt !== firstRender.current;
    const timer = setTimeout(() => void refresh(force), force ? DEBOUNCE_MS : 0);
    return () => clearTimeout(timer);
  }, [profileId, renderedAt]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh(false);
    };
    const onOnline = () => void refresh(false);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return null;
}
