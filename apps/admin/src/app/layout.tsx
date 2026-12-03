import { SkipLink, THEME_COLOR } from "@sano/ui";
import { fontVariables } from "@sano/ui/fonts";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { APP_VERSION } from "@/features/app-version/app-version";
import { AdminNav, AdminNavLinks } from "@/features/navigation/admin-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sano · Admin", template: "%s · Sano Admin" },
  description: "Panel do zarządzania przepisami",
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: rozszerzenia przeglądarki dopisują atrybuty do <html>
    // (np. data-google-analytics-opt-out). Działa tylko na atrybuty tego elementu, nie na dzieci.
    <html lang="pl" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <SkipLink />
        <div className="bg-ink text-paper">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-1.5">
            <p className="text-sm font-bold">
              <span translate="no">Sano</span>, panel admina{" "}
              <span className="text-paper/70 font-normal">
                <span className="sr-only">wersja </span>
                <span aria-hidden="true">v</span>
                {APP_VERSION}
              </span>
            </p>
            <Suspense fallback={<AdminNavLinks pathname={null} />}>
              <AdminNav />
            </Suspense>
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
