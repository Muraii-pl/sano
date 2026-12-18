import {
  OFFLINE_SCHEMA_VERSION,
  OFFLINE_SYNC_MAX_CHANGES,
  type OfflineChange,
  type OfflineChangeResultDto,
} from "@sano/core/offline";
import { addSyncProblems } from "./sync-problems";
import { deleteChanges, readOutbox, settleChanges, type OutboxEntry } from "./store";

/** Bez odpowiedzi w tym czasie uznajemy serwer za nieosiągalny (słaba sieć w telefonie). */
export const OFFLINE_REQUEST_TIMEOUT_MS = 15_000;

/**
 * Wynik wysyłki kolejki: `offline` serwer nieosiągalny (kolejka zostaje), `skipped` serwer nie
 * przyjmie jej teraz (inny profil w ciasteczku albo brak profilu), `done` kolejka rozstrzygnięta
 * (`sent` = ile zmian poszło na serwer).
 */
export type SyncOutcome =
  { status: "offline" } | { status: "skipped" } | { status: "done"; sent: number };

/**
 * Wysyła kolejkę zmian offline profilu (`POST /offline/zmiany`, ADR 011 P8) i rozstrzyga wpisy:
 * zapisane nanosi na migawkę, konflikty i odrzucone usuwa z komunikatem, `retry` zostawia. Jedna
 * wysyłka naraz na całe urządzenie (Web Locks): dwie karty wysyłające te same zmiany dawałyby
 * fałszywe konflikty, bo `from` drugiej już by się nie zgadzało.
 */
export async function syncOutbox(profileId: string): Promise<SyncOutcome> {
  if (typeof navigator.locks?.request !== "function") return sync(profileId);
  return navigator.locks.request("sano-offline-sync", () => sync(profileId));
}

async function sync(profileId: string): Promise<SyncOutcome> {
  const entries = await readOutbox(profileId);
  // Wpisy z innej wersji formatu (stara aplikacja, P11): serwer ich nie zrozumie.
  const stale = entries.filter((e) => e.schemaVersion !== OFFLINE_SCHEMA_VERSION);
  if (stale.length > 0) {
    await deleteChanges(stale.map((e) => e.id));
    addSyncProblems(
      profileId,
      stale.map((e) => `Nie zapisano: ${e.label}. Zmiana z poprzedniej wersji aplikacji.`),
    );
  }
  const pending = entries.filter((e) => e.schemaVersion === OFFLINE_SCHEMA_VERSION);
  let sent = 0;
  for (let start = 0; start < pending.length; start += OFFLINE_SYNC_MAX_CHANGES) {
    const batch = pending.slice(start, start + OFFLINE_SYNC_MAX_CHANGES);
    let response: Response;
    try {
      response = await fetch("/offline/zmiany", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId, changes: batch.map(toChange) }),
        cache: "no-store",
        signal: AbortSignal.timeout(OFFLINE_REQUEST_TIMEOUT_MS),
      });
    } catch {
      return { status: "offline" }; // brak sieci albo limit czasu
    }
    if (response.status === 401 || response.status === 409) return { status: "skipped" };
    // 5xx i odpowiedzi pośrednika (serwer wyłączony za `tailscale serve`): spróbujemy później.
    if (response.status >= 500) return { status: "offline" };
    if (!response.ok) {
      // Inny błąd żądania (400, 413, 415) się nie poprawi: bez tego kolejka utknęłaby na zawsze.
      await deleteChanges(batch.map((e) => e.id));
      addSyncProblems(
        profileId,
        batch.map((e) => `Nie zapisano: ${e.label}. Serwer odrzucił zmiany (${response.status}).`),
      );
      sent += batch.length;
      continue;
    }
    const { results } = (await response.json()) as { results: OfflineChangeResultDto[] };
    await settle(profileId, batch, results);
    sent += batch.length;
  }
  return { status: "done", sent };
}

async function settle(
  profileId: string,
  batch: readonly OutboxEntry[],
  results: readonly OfflineChangeResultDto[],
): Promise<void> {
  const byId = new Map(batch.map((e) => [e.id, e]));
  const resolved = results.filter((r) => r.status !== "retry");
  const applied = resolved.flatMap((r) => {
    const entry = byId.get(r.id);
    return r.status === "applied" && entry ? [entry] : [];
  });
  await settleChanges(
    profileId,
    resolved.map((r) => r.id),
    applied,
  );
  addSyncProblems(
    profileId,
    resolved.flatMap((r) => {
      const entry = byId.get(r.id);
      if (r.status === "applied" || !entry) return [];
      return [
        r.status === "conflict"
          ? `Nie zapisano: ${entry.label}. W międzyczasie zmieniono to na innym urządzeniu.`
          : `Nie zapisano: ${entry.label}. ${r.message ?? "Serwer odrzucił zmianę."}`,
      ];
    }),
  );
}

/** Na serwer idą tylko pola zmiany (bez profilu, klucza i opisu z urządzenia). */
function toChange(entry: OutboxEntry): OfflineChange {
  return entry.kind === "mealState"
    ? {
        id: entry.id,
        kind: entry.kind,
        date: entry.date,
        position: entry.position,
        state: entry.state,
        from: entry.from,
        profileVersion: entry.profileVersion,
      }
    : {
        id: entry.id,
        kind: entry.kind,
        listId: entry.listId,
        productId: entry.productId,
        checked: entry.checked,
      };
}
