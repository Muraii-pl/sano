import { SkipLink, THEME_COLOR } from "@sano/ui";
import { Suspense } from "react";
import { TabBar, TabBarLinks } from "@/features/navigation/tab-bar";
import { ServiceWorkerRegistration } from "@/features/pwa/service-worker-registration";
import { fontVariables } from "@sano/ui/fonts";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sano", template: "%s · Sano" },
  description: "Planowanie posiłków na cały dzień",
  // iOS: nazwa pod ikoną na ekranie początkowym i tryb pełnoekranowy po dodaniu (manifest iOS czyta tylko częściowo).
  appleWebApp: { title: "Sano", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: rozszerzenia przeglądarki dopisują atrybuty do <html>
    // (np. data-google-analytics-opt-out). Działa tylko na atrybuty tego elementu, nie na dzieci.
    <html lang="pl" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      {/* pb: miejsce na dolny pasek zakładek (56 px + bezpieczny obszar telefonu). */}
      <body className="flex min-h-full flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
        <SkipLink />
        {children}
        <Suspense fallback={<TabBarLinks pathname={null} />}>
          <TabBar />
        </Suspense>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
