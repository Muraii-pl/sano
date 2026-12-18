import { offlineSnapshotResponse } from "@/features/offline/snapshot-response";

/** Migawka danych do trybu offline (ADR 011); logika w `features/offline`. */
export function GET(): Promise<Response> {
  return offlineSnapshotResponse();
}
