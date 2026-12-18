import type { Metadata } from "next";
import { OfflineApp } from "@/features/offline/offline-app";

export const metadata: Metadata = { title: "Brak połączenia" };

/**
 * Strona bez sieci (ADR 009, ADR 011). Service worker zapisuje ją przy instalacji i podaje zamiast
 * strony, której nie da się pobrać bez sieci. Musi być w pełni statyczna: bez bazy, ciasteczek
 * i `connection()`, bo jej HTML trafia do cache raz na wersję aplikacji. Dane rysuje w przeglądarce
 * widok offline z migawki zapisanej na urządzeniu, a bez niej zostaje „Brak połączenia”.
 */
export default function OfflinePage() {
  return <OfflineApp />;
}
