import { fontVariables } from "@sano/ui/fonts";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sano · Admin",
  description: "Panel do zarządzania przepisami",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <div className="bg-ink text-paper">
          <p className="mx-auto max-w-5xl px-4 py-2 text-sm font-bold">Sano, panel admina</p>
        </div>
        {children}
      </body>
    </html>
  );
}
