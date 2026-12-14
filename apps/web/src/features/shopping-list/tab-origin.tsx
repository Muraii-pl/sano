"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * Identyfikator karty z listą zakupów (`origin`): formularze wysyłają go z każdą zmianą, a strumień
 * SSE tej karty pomija sygnał o własnej zmianie, bo akcja i tak odświeża stronę (`refresh()`).
 * Bez tego każda zmiana dawałaby dwa pełne odświeżenia. Tworzony dopiero w przeglądarce (render
 * serwera i hydratacja muszą być takie same), bez `crypto.randomUUID`, które wymaga HTTPS.
 */
const TabOriginContext = createContext("");

export function TabOriginProvider({ children }: { children: ReactNode }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    // Jednorazowe ustawienie po montażu (wartość tylko z przeglądarki).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigin(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  }, []);
  return <TabOriginContext.Provider value={origin}>{children}</TabOriginContext.Provider>;
}

export function useTabOrigin(): string {
  return useContext(TabOriginContext);
}

/** Ukryte pole `origin` w formularzu listy. */
export function OriginField() {
  return <input type="hidden" name="origin" value={useTabOrigin()} />;
}
