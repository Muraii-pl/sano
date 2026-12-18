import {
  OFFLINE_SCHEMA_VERSION,
  withOfflineChanges,
  type OfflineChange,
  type OfflineSnapshotDto,
} from "@sano/core/offline";

/**
 * Pamięć trybu offline na urządzeniu (IndexedDB, ADR 011). Dwa magazyny: `snapshots` (migawka
 * na profil, klucz `profileId`) i `outbox` (kolejka zmian offline). Własny mały wrapper zamiast
 * biblioteki: kilka operacji na dwóch magazynach. Tylko w przeglądarce.
 */

const DB_NAME = "sano-offline";
/** Wersja struktury bazy (magazyny, indeksy), nie formatu danych (`OFFLINE_SCHEMA_VERSION`). */
const DB_VERSION = 1;
const SNAPSHOTS = "snapshots";
const OUTBOX = "outbox";

let dbPromise: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SNAPSHOTS)) {
        db.createObjectStore(SNAPSHOTS, { keyPath: "profileId" });
      }
      if (!db.objectStoreNames.contains(OUTBOX)) {
        db.createObjectStore(OUTBOX, { keyPath: "id" }).createIndex("profileId", "profileId");
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Inna karta otwiera nowszą wersję bazy: zamknij, żeby jej nie blokować.
      db.onversionchange = () => {
        db.close();
        dbPromise = undefined;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = undefined;
      reject(request.error);
    };
  });
  return dbPromise;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Migawka na urządzeniu. `staleAt` (czas urządzenia): serwer zapisał potem zmiany z kolejki.
 * Są już naniesione na migawkę (`settleChanges`), ale reszta danych może być starsza, więc
 * odświeżacz pobiera ją od razu, a migawka pobrana przed tą chwilą jej nie nadpisze.
 */
export type StoredSnapshot = OfflineSnapshotDto & { staleAt?: string };

/** Migawka profilu albo `undefined` (brak, albo zapisana w starym formacie danych). */
export async function readSnapshot(profileId: string): Promise<StoredSnapshot | undefined> {
  const db = await openDb();
  const stored = await done<StoredSnapshot | undefined>(
    db.transaction(SNAPSHOTS).objectStore(SNAPSHOTS).get(profileId),
  );
  return stored?.schemaVersion === OFFLINE_SCHEMA_VERSION ? stored : undefined;
}

/**
 * Zapisuje pobraną migawkę, jeśli jest nowsza od zapisanej: `fetchedAt` z zegara serwera, a przy
 * migawce z `staleAt` liczy się chwila wysłania żądania (`requestedAt`, zegar urządzenia). Inaczej
 * wolniejsze pobranie (druga karta, żądanie sprzed wysyłki kolejki) cofnęłoby dane. Zwraca, czy
 * zapisała.
 */
export async function writeSnapshot(
  snapshot: OfflineSnapshotDto,
  requestedAt: string,
): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction(SNAPSHOTS, "readwrite");
  const store = tx.objectStore(SNAPSHOTS);
  let written = false;
  const request = store.get(snapshot.profileId);
  request.onsuccess = () => {
    const stored = request.result as StoredSnapshot | undefined;
    const older =
      stored?.schemaVersion === OFFLINE_SCHEMA_VERSION &&
      (stored.fetchedAt > snapshot.fetchedAt ||
        (stored.staleAt !== undefined && requestedAt < stored.staleAt));
    if (older) return;
    store.put(snapshot);
    written = true;
  };
  await transactionDone(tx);
  return written;
}

/** Usuwa migawkę profilu (np. po „Zmień profil”: urządzenie nie pokazuje już jego danych). */
export async function deleteSnapshot(profileId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(SNAPSHOTS, "readwrite");
  tx.objectStore(SNAPSHOTS).delete(profileId);
  await transactionDone(tx);
}

/**
 * Zmiana zrobiona offline, czekająca na wysyłkę (P7). Pola z `OfflineChange` idą na serwer,
 * reszta zostaje na urządzeniu: `key` wskazuje posiłek albo produkt (kolejna zmiana tego samego
 * zastępuje wpis), `label` opisuje zmianę w komunikacie, gdy nie da się jej zapisać.
 */
export type OutboxEntry = OfflineChange & {
  profileId: string;
  key: string;
  label: string;
  createdAt: string;
  /** Wersja formatu wpisu (`OFFLINE_SCHEMA_VERSION`, P11). */
  schemaVersion: number;
};

/** Kolejka profilu od najstarszej zmiany. */
export async function readOutbox(profileId: string): Promise<OutboxEntry[]> {
  const db = await openDb();
  const entries = await done<OutboxEntry[]>(
    db.transaction(OUTBOX).objectStore(OUTBOX).index("profileId").getAll(profileId),
  );
  return entries.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * Zapisuje zmianę w miejsce wcześniejszej zmiany tego samego posiłku albo produktu (`key`),
 * albo tylko usuwa wcześniejszą (`entry` = `null`: wynik wraca do stanu z serwera).
 */
export async function replaceChange(
  profileId: string,
  key: string,
  entry: OutboxEntry | null,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(OUTBOX, "readwrite");
  const store = tx.objectStore(OUTBOX);
  const cursorRequest = store.index("profileId").openCursor(profileId);
  cursorRequest.onsuccess = () => {
    const cursor = cursorRequest.result;
    if (cursor) {
      if ((cursor.value as OutboxEntry).key === key) cursor.delete();
      cursor.continue();
    } else if (entry) {
      store.put(entry);
    }
  };
  await transactionDone(tx);
}

/**
 * Wynik wysyłki w jednej transakcji: usuwa rozstrzygnięte wpisy (po id: wpis zastąpiony w trakcie
 * wysyłki zostaje), zapisane przez serwer (`applied`) nanosi na migawkę i oznacza ją `staleAt`. Zmiany są wtedy na urządzeniu bez przerwy (w kolejce, potem w migawce), także gdy
 * sieć zniknie, zanim pobierze się nowa migawka. To już stan serwera, nie lokalny.
 */
export async function settleChanges(
  profileId: string,
  resolvedIds: readonly string[],
  applied: readonly OfflineChange[],
): Promise<void> {
  if (resolvedIds.length === 0) return;
  const db = await openDb();
  const tx = db.transaction([OUTBOX, SNAPSHOTS], "readwrite");
  for (const id of resolvedIds) tx.objectStore(OUTBOX).delete(id);
  // Także same konflikty: ktoś zmienił dane na serwerze, więc migawka jest nieaktualna.
  const snapshots = tx.objectStore(SNAPSHOTS);
  const request = snapshots.get(profileId);
  request.onsuccess = () => {
    const stored = request.result as StoredSnapshot | undefined;
    if (stored?.schemaVersion !== OFFLINE_SCHEMA_VERSION) return;
    snapshots.put({
      ...withOfflineChanges(stored, applied),
      staleAt: new Date().toISOString(),
    });
  };
  await transactionDone(tx);
}

/** Usuwa wpisy z kolejki bez zmian w migawce (np. w formacie poprzedniej wersji aplikacji). */
export async function deleteChanges(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(OUTBOX, "readwrite");
  for (const id of ids) tx.objectStore(OUTBOX).delete(id);
  await transactionDone(tx);
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
