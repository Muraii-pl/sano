import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Sano · Admin",
  description: "Panel do zarządzania przepisami",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-stone-200 px-8 py-4 dark:border-stone-800">
          <span className="font-semibold">Sano</span>
          <span className="ml-2 text-sm text-stone-500">admin</span>
        </header>
        {children}
      </body>
    </html>
  );
}
