import "server-only";
import { NotFoundError, ZodError } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import { cookies } from "next/headers";
import { PROFILE_COOKIE } from "@/features/profile/current-profile";

/**
 * Migawka trybu offline (ADR 011) dla Route Handlera `GET /offline/dane`: plan dwóch tygodni,
 * przepisy z planu i listy zakupów profilu z ciasteczka, jako JSON do zapisania w IndexedDB.
 * Bez profilu (albo profil usunięty) 401: urządzenie nie ma czego zapisać. Bez cache: dane
 * zmieniają się z każdą zmianą planu.
 */
export async function offlineSnapshotResponse(): Promise<Response> {
  const profileId = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (!profileId) return noProfile();
  try {
    const snapshot = await getWebCore().offline.snapshot.execute({ profileId });
    return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ZodError) return noProfile();
    throw error;
  }
}

function noProfile(): Response {
  return new Response("Wybierz profil", {
    status: 401,
    headers: { "Cache-Control": "no-store" },
  });
}
