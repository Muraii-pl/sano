"use client";

import {
  startTransition,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** Powrót do karty daje naraz `visibilitychange` i `focus`: jeden odczyt na taki powrót. */
const RETURN_DEDUPE_MS = 1000;

/**
 * Czy w tej karcie kliknięto link do słownika. Dopiero wtedy powrót do karty albo okna odświeża
 * listy: zwykłe przełączanie okien nie woła serwera, a zapis zaraz po powrocie nie czeka w kolejce
 * Server Actions na zbędny odczyt. Zostaje do przeładowania strony (w drugiej karcie można dodać
 * kilka pozycji i wracać kilka razy).
 */
let dictionaryOpened = false;

/**
 * Link z formularza do słownika (miary, grupy, produkty) w nowej karcie: przejście w tej samej
 * karcie gubiło niezapisane pola. Po dodaniu pozycji wystarczy wrócić do karty albo okna
 * z formularzem, a `useDictionaryOnReturn` dociągnie nową listę.
 */
export function DictionaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      onClick={() => {
        dictionaryOpened = true;
      }}
      className="text-ink font-bold underline underline-offset-4"
    >
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (otwiera się w nowej karcie)</span>
    </a>
  );
}

/**
 * Lista ze słownika, odświeżana, gdy użytkownik wraca do karty (`visibilitychange`) albo okna
 * (`focus`, np. słownik w osobnym oknie obok) po kliknięciu `DictionaryLink`. Odświeża tylko tę
 * listę (Server Action `load`), nie stronę: pola formularza, jego klucz i wersja zostają nietknięte,
 * więc cudza zmiana w międzyczasie nadal kończy się konfliktem przy zapisie, a nie cichą utratą pól.
 * `merge` łączy poprzednią listę z nową (np. zostawia pozycję wybraną w formularzu, która z nowej
 * listy wypadła). Nowe dane strony (np. po własnym zapisie i odświeżeniu) zastępują listę.
 */
export function useDictionaryOnReturn<T>(
  fromServer: T,
  load: () => Promise<T>,
  merge: (previous: T, next: T) => T = (_previous, next) => next,
): T {
  const [state, setState] = useState({ fromServer, value: fromServer });
  // Nowe dane strony: wracamy do nich (wzorzec „stan z propsów”).
  if (state.fromServer !== fromServer) setState({ fromServer, value: fromServer });

  const lastRefresh = useRef(0);
  const refresh = useEffectEvent(() => {
    if (!dictionaryOpened || Date.now() - lastRefresh.current < RETURN_DEDUPE_MS) return;
    lastRefresh.current = Date.now();
    startTransition(async () => {
      try {
        const next = await load();
        setState((current) => ({ ...current, value: merge(current.value, next) }));
      } catch {
        // Bez listy z serwera zostaje poprzednia; zapis i tak sprawdzi dane. Tak kończy się też
        // karta otwarta przed wdrożeniem nowej wersji (stara akcja: „Failed to find Server Action”).
      }
    });
  });
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, []);
  return state.value;
}
