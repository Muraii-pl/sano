import { shoppingEventsResponse } from "@/features/shopping-list/events-stream";

/** Zdarzenia listy zakupów na żywo (SSE, ADR 010); logika w `features/shopping-list`. */
export function GET(request: Request): Promise<Response> {
  return shoppingEventsResponse(request);
}
