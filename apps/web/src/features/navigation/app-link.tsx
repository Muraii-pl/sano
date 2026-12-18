"use client";

import Link from "next/link";
import { createContext, useContext, type ComponentProps, type ReactNode } from "react";

/** Nawigacja widoku offline: zmiana adresu bez pobierania strony (`history.pushState`). */
export type AppNavigate = (href: string, options: { replace: boolean; scroll: boolean }) => void;

const AppNavigationContext = createContext<AppNavigate | null>(null);

/**
 * Widok offline (ADR 011) podaje tu swoją nawigację. Poza nim `AppLink` to zwykły `next/link`.
 */
export function AppNavigationProvider({
  navigate,
  children,
}: {
  navigate: AppNavigate;
  children: ReactNode;
}) {
  return <AppNavigationContext.Provider value={navigate}>{children}</AppNavigationContext.Provider>;
}

type AppLinkProps = Omit<ComponentProps<"a">, "href"> & {
  href: string;
  replace?: boolean;
  scroll?: boolean;
};

/**
 * Link we wspólnych widokach dnia, przepisu i listy zakupów (ADR 011, P4). Online to `next/link`.
 * Offline router Next pobierałby dane strony z serwera, więc link tylko zmienia adres, a widok
 * offline rysuje go z migawki. Kliknięcie z modyfikatorem (nowa karta) zostaje zwykłym linkiem.
 */
export function AppLink({ href, replace = false, scroll = true, onClick, ...props }: AppLinkProps) {
  const navigate = useContext(AppNavigationContext);
  if (!navigate) return <Link href={href} replace={replace} scroll={scroll} {...props} />;
  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(href, { replace, scroll });
      }}
      {...props}
    />
  );
}
