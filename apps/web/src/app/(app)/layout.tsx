import { Suspense } from "react";
import { MainNavigation } from "@/features/navigation/main-navigation";

/**
 * Ekrany aplikacji z dolnym menu. Menu czyta profil z ciasteczka, więc jest tu, a nie w root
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
    </>
  );
}
