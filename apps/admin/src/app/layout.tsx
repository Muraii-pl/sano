import { SkipLink, THEME_COLOR } from "@sano/ui";
import { fontVariables } from "@sano/ui/fonts";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sano · Admin",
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
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-bold">
            <span translate="no">Sano</span>, panel admina
          </p>
        </div>
        {children}
      </body>
    </html>
  );
}
