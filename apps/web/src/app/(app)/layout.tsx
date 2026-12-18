import { Suspense } from "react";
import { MainNavigation } from "@/features/navigation/main-navigation";
import { OfflineDataSync } from "@/features/offline/offline-data-sync";

/**
 * Ekrany aplikacji z dolnym menu i zapisem danych do trybu offline. Menu czyta profil z ciasteczka, więc jest tu, a nie w root
 * layoucie: `/offline` (poza grupą) musi zostać w pełni statyczna (ADR 009).
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {children}
      {/* Bez fallbacku: przed odczytem profilu nie wiadomo, czy menu ma być (wybór domownika). */}
      <Suspense fallback={null}>
        <MainNavigation />
      </Suspense>
      {/* Tryb offline (ADR 011): wysyłka kolejki i migawka w tle, komunikaty o niezapisanych
          zmianach i pasek po utracie sieci. Po menu: panel komunikatów stoi nad jego odstępem. */}
      <Suspense fallback={null}>
        <OfflineDataSync />
      </Suspense>
    </>
  );
}
