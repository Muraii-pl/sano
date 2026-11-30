"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Przepisy" },
  { href: "/produkty", label: "Produkty" },
] as const;

/** Główna nawigacja panelu. Klient tylko po to, żeby zaznaczyć bieżącą sekcję (`aria-current`). */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Sekcje panelu">
      <ul className="flex gap-1">
        {LINKS.map(({ href, label }) => {
          const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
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
