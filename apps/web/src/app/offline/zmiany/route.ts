import { offlineChangesResponse } from "@/features/offline/changes-response";

/** Kolejka zmian offline do zapisania (ADR 011). Logika: `features/offline/changes-response.ts`. */
export function POST(request: Request): Promise<Response> {
  return offlineChangesResponse(request);
}
