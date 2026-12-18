import { connection } from "next/server";
import { loadCurrentProfile } from "@/features/profile/current-profile";
import { ConnectionLost, SyncProblems } from "./offline-status";
import { ForgetOfflineProfile } from "./forget-offline-profile";
import { SnapshotRefresher } from "./snapshot-refresher";

/**
 * Tryb offline (ADR 011) na stronach z profilem: wysyłka kolejki i migawka, komunikaty o zmianach
 * offline, których nie zapisano, i pasek po utracie sieci. Czyta ciasteczko, więc w layoucie musi
 * być w `<Suspense>`. Bez profilu nic nie pobiera, a widok offline zapomina profil.
 */
export async function OfflineDataSync() {
  // Poza `try`: przy prerenderze `connection()` przerywa render i nie może trafić do `catch`.
  await connection();
  let profileId: string | undefined;
  try {
    profileId = (await loadCurrentProfile())?.id;
  } catch {
    return null; // błąd bazy zgłosi strona; migawka poczeka na następny render
  }
  if (!profileId) return <ForgetOfflineProfile />;
  return (
    <>
      <SnapshotRefresher profileId={profileId} renderedAt={renderStamp()} />
      <SyncProblems profileId={profileId} />
      <ConnectionLost />
    </>
  );
}

/**
 * Chwila renderu na serwerze. Komponent jest dynamiczny (ciasteczko, `connection()`), więc
 * renderuje się przy każdym żądaniu, a nowa wartość to sygnał „dane na ekranie się zmieniły”.
 */
function renderStamp(): number {
  return Date.now();
}
