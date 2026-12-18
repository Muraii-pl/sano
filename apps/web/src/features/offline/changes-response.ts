import "server-only";
import { NotFoundError, ZodError } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import { cookies } from "next/headers";
import { PROFILE_COOKIE } from "@/features/profile/current-profile";

/**
 * Synchronizacja kolejki zmian offline (ADR 011) dla Route Handlera `POST /offline/zmiany`.
 * Ciało: `{ profileId, changes }`. Profil, który działa, jest zawsze z ciasteczka (jak w akcjach),
 * a `profileId` z ciała tylko go potwierdza: kolejka innego profilu (dwa profile na jednym
 * urządzeniu) czeka, aż ten profil zostanie wybrany (409). Odpowiedź: wynik każdej zmiany.
 *
 * Route Handler zamiast Server Action: kolejkę wysyła też widok offline, czyli strona `/offline`
 * podana pod dowolnym adresem, a Server Action trafia do strony pod bieżącym adresem.
 * Tylko JSON: przeglądarka wysyła takie żądanie z innego originu dopiero po zgodzie CORS
 * (preflight), której endpoint nie daje. `SameSite=Lax` ciasteczka nie wystarczy, bo inne porty
 * tego hosta (np. admin `:8443`) to ta sama witryna.
 */

/** Pełna kolejka (`OFFLINE_SYNC_MAX_CHANGES` wpisów) to kilkadziesiąt KB; więcej to nie kolejka. */
const MAX_BODY_BYTES = 256 * 1024;
export async function offlineChangesResponse(request: Request): Promise<Response> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return text("Oczekiwano JSON", 415);
  }
  const profileId = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (!profileId) return text("Wybierz profil", 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return text("Za duża lista zmian", 413);
  }
  let body: { profileId?: unknown; changes?: unknown };
  try {
    const raw = await request.text();
    // Bez `content-length` (np. ciało strumieniowane) sprawdzamy po odczycie.
    if (raw.length > MAX_BODY_BYTES) return text("Za duża lista zmian", 413);
    body = JSON.parse(raw) as typeof body;
  } catch {
    return text("Niepoprawny JSON", 400);
  }
  if (body.profileId !== profileId) return text("Kolejka innego profilu", 409);
  if (!Array.isArray(body.changes)) return text("Niepoprawna lista zmian", 400);
  const changes: unknown[] = body.changes;
  const core = getWebCore();
  try {
    await core.profiles.get.execute({ profileId });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ZodError) {
      return text("Wybierz profil", 401);
    }
    throw error;
  }
  try {
    const results = await core.offline.sync.execute({ profileId, changes });
    return Response.json({ results }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Zły kształt całości (np. ponad `OFFLINE_SYNC_MAX_CHANGES`); złe pojedyncze wpisy wracają
    // w wynikach jako `rejected`.
    if (error instanceof ZodError) return text("Niepoprawna lista zmian", 400);
    throw error;
  }
}

function text(message: string, status: number): Response {
  return new Response(message, { status, headers: { "Cache-Control": "no-store" } });
}
