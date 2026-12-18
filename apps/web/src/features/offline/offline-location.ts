"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { AppNavigate } from "@/features/navigation/app-link";

/** Zdarzenie po własnej zmianie adresu (`pushState` nie wywołuje `popstate`). */
const NAVIGATE_EVENT = "sano:offline-navigate";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

function currentHref(): string {
  return window.location.pathname + window.location.search;
}

/**
 * Adres widoku offline (ADR 011). Service worker podaje stronę `/offline` pod adresem, o który
 * prosił użytkownik, więc widok czyta `location`, a przechodzi przez `history.pushState` bez
 * pobierania czegokolwiek. Router Next zapamiętuje takie wpisy i przy „Wstecz” odtwarza tę samą
 * stronę, więc działa też przycisk „Wstecz”. Na serwerze (prerender `/offline`) adresu nie ma: `null`.
 */
export function useOfflineLocation(): { href: string | null; navigate: AppNavigate } {
  const href = useSyncExternalStore(subscribe, currentHref, () => null);
  const navigate = useCallback<AppNavigate>((to, { replace, scroll }) => {
    if (replace) window.history.replaceState(null, "", to);
    else window.history.pushState(null, "", to);
    window.dispatchEvent(new Event(NAVIGATE_EVENT));
    if (scroll) window.scrollTo(0, 0);
  }, []);
  return { href, navigate };
}
