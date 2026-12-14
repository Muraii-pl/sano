"use client";

import { CalendarIcon, CartIcon, UserIcon } from "@sano/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";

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
 * Dolny pasek zakładek (menu web). Klient tylko po to, żeby zaznaczyć bieżącą zakładkę.
 * `usePathname()` to dane z żądania: w layoucie w `<Suspense>` z `TabBarLinks` jako fallback.
 */
export function TabBar() {
  return <TabBarLinks pathname={usePathname()} />;
}

/** Same zakładki; `pathname = null` (fallback przed odczytem adresu) = bez zaznaczenia. */
export function TabBarLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Główne"
      className="border-line bg-sheet fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map(({ href, label, icon: Icon, matches }) => (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={pathname !== null && matches(pathname) ? "page" : undefined}
              className="text-muted aria-[current=page]:text-ink flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-4"
            >
              <Icon className="text-xl" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
