import type { ProfileId } from "@sano/domain";

/**
 * Port: powiadomienia „lista zakupów profilu się zmieniła” do odświeżania na żywo (SSE, ADR 010).
 * Kluczem jest profil: właściciel listy (zmiana listy i zmiana planu dnia właściciela to ten sam
 * sygnał, bo lista liczy się z jego planu) albo odbiorca udostępnienia (dostał albo stracił
 * listę). Powiadomienie niesie tylko „odśwież” i opcjonalne `origin`: identyfikator karty, która
 * zrobiła zmianę (ta karta odświeża się sama po akcji, więc sygnał pomija). Odbiorca czyta listę
 * na nowo przez use case, z kontrolą dostępu.
 * Implementacja w infrastrukturze (Postgres `LISTEN/NOTIFY`), więc działa między procesami.
 */
export interface ShoppingListEvents {
  publish(profileId: ProfileId, origin?: string): Promise<void>;
  /** Słuchanie zmian podanych profili; zwraca wypisanie. Rzuca, gdy nie da się słuchać. */
  subscribe(
    profileIds: readonly ProfileId[],
    onChange: (origin: string | undefined) => void,
  ): Promise<() => void>;
}

/**
 * Wysłanie powiadomienia po udanym zapisie. Błąd powiadomienia nie może zepsuć akcji, której
 * zapis już się udał: brak odświeżenia na żywo to mniejsze zło (strona odświeży się przy
 * następnym wejściu), więc błąd tylko logujemy, niezależnie od implementacji portu.
 */
export async function publishAfterSave(
  events: ShoppingListEvents,
  profileIds: readonly ProfileId[],
  origin?: string,
): Promise<void> {
  for (const profileId of new Set(profileIds)) {
    try {
      await events.publish(profileId, origin);
    } catch (error) {
      console.error("Powiadomienie o zmianie listy zakupów nie wyszło", error);
    }
  }
}

/** Bez powiadomień (np. skrypty): zapis działa, nikt nie słucha. */
export const silentShoppingListEvents: ShoppingListEvents = {
  publish: async () => {},
  subscribe: async () => () => {},
};
