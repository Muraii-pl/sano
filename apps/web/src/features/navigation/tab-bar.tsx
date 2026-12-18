"use client";

import { CalendarIcon, CartIcon, UserIcon } from "@sano/ui";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { AppLink } from "./app-link";

interface Tab {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Czy zakładka jest bieżąca dla adresu (np. wybór przepisu należy do „Dzień”). */
  matches: (pathname: string) => boolean;
}

const TABS: readonly Tab[] = [
  {
    href: "/",
    label: "Dzień",
    icon: CalendarIcon,
    matches: (p) => p === "/" || p.startsWith("/posilek") || p.startsWith("/przepisy"),
  },
  { href: "/zakupy", label: "Zakupy", icon: CartIcon, matches: (p) => p.startsWith("/zakupy") },
  { href: "/profil", label: "Profil", icon: UserIcon, matches: (p) => p.startsWith("/profil") },
];

/**
 * Dolny pasek zakładek (menu web) z miejscem pod nim. Klient tylko po to, żeby zaznaczyć bieżącą
 * zakładkę. Renderuje go `MainNavigation` (tylko przy wybranym profilu, w `<Suspense>`) i widok
 * offline (ADR 011), który podaje adres sam (`pathname`), bo router Next zna tam tylko `/offline`.
 */
export function TabBar({ pathname: offlinePathname }: { pathname?: string }) {
  const routerPathname = usePathname();
  const pathname = offlinePathname ?? routerPathname;
  return (
    <>
      {/* Miejsce na stały pasek (56 px + bezpieczny obszar telefonu), żeby nie zasłaniał treści. */}
      <div aria-hidden="true" className="h-[calc(3.5rem+env(safe-area-inset-bottom))] shrink-0" />
      <nav
        aria-label="Główne"
        className="border-line bg-sheet fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto flex max-w-md">
          {TABS.map(({ href, label, icon: Icon, matches }) => (
            <li key={href} className="flex-1">
              <AppLink
                href={href}
                aria-current={matches(pathname) ? "page" : undefined}
                className="text-muted aria-[current=page]:text-ink flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-4"
              >
                <Icon className="text-xl" />
                {label}
              </AppLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
