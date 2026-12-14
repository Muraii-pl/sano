import "server-only";
import { NotFoundError, ZodError } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import { cookies } from "next/headers";
import { PROFILE_COOKIE } from "@/features/profile/current-profile";

/** Komentarz SSE co tyle ms: proxy (`tailscale serve`) i przeglądarka nie zamykają ciszy. */
const HEARTBEAT_MS = 25_000;

/**
 * Strumień zdarzeń listy zakupów (SSE, ADR 010) dla Route Handlera `GET /zakupy/zdarzenia`:
 * „change”, gdy zmieni się lista widoczna dla profilu z ciasteczka (własna albo udostępniona) albo
 * plan jej właściciela. Bez danych w treści: strona sama czyta listę od nowa przez use case,
 * z kontrolą dostępu. Zmiany z karty `?karta=` (jej `origin`) pomija, bo karta odświeża się sama
 * po akcji. WebSocketów Route Handlery nie obsługują, a wystarczy kanał serwer → przeglądarka.
 */
export async function shoppingEventsResponse(request: Request): Promise<Response> {
  const profileId = (await cookies()).get(PROFILE_COOKIE)?.value;
  // Bez profilu odpowiedź inna niż 200: EventSource wtedy nie łączy się ponownie.
  if (!profileId || !(await profileExists(profileId))) {
    return new Response("Wybierz profil", { status: 401 });
  }

  const tab = new URL(request.url).searchParams.get("karta");
  const encoder = new TextEncoder();
  let cleanup: (() => void) | undefined;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          cleanup?.(); // strumień już zamknięty
        }
      };
      const unsubscribe = await getWebCore().shopping.watch.execute({ profileId }, (origin) => {
        if (origin && origin === tab) return;
        send("event: change\ndata: \n\n");
      });
      const heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);
      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        cleanup = undefined;
      };
      // Po zerwaniu EventSource łączy się ponownie po 3 s; pierwszy komentarz otwiera strumień.
      send("retry: 3000\n\n");
      request.signal.addEventListener("abort", () => {
        cleanup?.();
        try {
          controller.close();
        } catch {
          // już zamknięty
        }
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

async function profileExists(profileId: string): Promise<boolean> {
  try {
    await getWebCore().profiles.get.execute({ profileId });
    return true;
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ZodError) return false;
    throw error;
  }
}
