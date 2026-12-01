"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  // Przepisy: lista pod „/”, formularze pod „/przepisy/…”.
  { href: "/", label: "Przepisy", also: "/przepisy" },
  { href: "/grupy", label: "Grupy" },
  { href: "/produkty", label: "Produkty" },
  { href: "/miary", label: "Miary" },
  { href: "/ustawienia", label: "Ustawienia" },
] satisfies readonly { href: string; label: string; also?: string }[];

function isCurrent(link: { href: string; also?: string }, pathname: string): boolean {
  if (link.also && pathname.startsWith(link.also)) return true;
  return link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
}

/**
 * Główna nawigacja panelu. Klient tylko po to, żeby zaznaczyć bieżącą sekcję (`aria-current`).
 * `usePathname()` to dane z żądania: w layoucie musi być w `<Suspense>` z `AdminNavLinks` jako fallback.
 */
export function AdminNav() {
  return <AdminNavLinks pathname={usePathname()} />;
}

/** Same linki; `pathname = null` (fallback przed odczytem adresu) = bez zaznaczenia. */
export function AdminNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Sekcje panelu">
      <ul className="flex gap-1">
        {LINKS.map((link) => {
          const { href, label } = link;
          const current = pathname !== null && isCurrent(link, pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="hover:bg-ink-strong aria-[current=page]:bg-paper aria-[current=page]:text-ink rounded-control inline-flex min-h-9 items-center px-3 text-sm font-bold transition-colors"
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
