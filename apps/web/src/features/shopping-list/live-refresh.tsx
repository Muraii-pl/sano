"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTabOrigin } from "./tab-origin";

/** Kilka zmian naraz (np. szybkie odhaczanie przez drugą osobę) daje jedno odświeżenie. */
const DEBOUNCE_MS = 300;

/**
 * Odświeżanie listy zakupów na żywo (SSE, ADR 010): serwer wysyła „change”, gdy zmieni się lista
 * widoczna dla profilu albo plan jej właściciela, a strona pobiera dane od nowa
 * (`router.refresh()`). Własne zmiany tej karty serwer pomija (`?karta=`), bo akcja odświeża
 * stronę sama. `EventSource` sam łączy się ponownie po zerwaniu; po ponownym połączeniu strona
 * też się odświeża, bo zmiany z przerwy mogły przepaść (pierwsze połączenie niczego nie odświeża).
 */
export function LiveRefresh() {
  const router = useRouter();
  const origin = useTabOrigin();
  useEffect(() => {
    if (!origin) return; // identyfikator karty powstaje po montażu
    let timer: ReturnType<typeof setTimeout> | undefined;
    let connectedBefore = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), DEBOUNCE_MS);
    };
    const source = new EventSource(`/zakupy/zdarzenia?karta=${encodeURIComponent(origin)}`);
    source.addEventListener("open", () => {
      if (connectedBefore) refresh();
      connectedBefore = true;
    });
    source.addEventListener("change", refresh);
    return () => {
      clearTimeout(timer);
      source.close();
    };
  }, [router, origin]);
  return null;
}
