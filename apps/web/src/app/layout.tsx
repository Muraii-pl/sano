import { SkipLink, THEME_COLOR } from "@sano/ui";
import { Suspense } from "react";
import { TabBar, TabBarLinks } from "@/features/navigation/tab-bar";
import { fontVariables } from "@sano/ui/fonts";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sano", template: "%s · Sano" },
  description: "Planowanie posiłków na cały dzień",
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
      </body>
    </html>
  );
}
