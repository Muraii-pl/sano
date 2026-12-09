"use client";

import { useEffect } from "react";
import { APP_VERSION } from "@/features/app-version/app-version";

const SW_VERSION = `${APP_VERSION}-${process.env.APP_BUILD_ID ?? "dev"}`;

/**
 * Rejestruje service worker (`public/sw.js`, ADR 009) tylko w buildzie produkcyjnym.
 * Wersja i identyfikator builda w adresie (`next.config.ts`) wymuszają nowy SW i nowy cache strony
 * offline po każdym buildzie, także bez podbicia wersji aplikacji.
 * W `next dev` wyrejestrowuje SW, który mógł zostać po buildzie produkcyjnym na tym samym adresie
 * (np. Docker i `pnpm dev` na `localhost:7410`), żeby nie podawał stron dev.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => registrations.forEach((r) => void r.unregister()));
      return;
    }
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(SW_VERSION)}`, {
        scope: "/",
        updateViaCache: "none",
      })
      .catch((error: unknown) =>
        console.error("Rejestracja service workera nie powiodła się", error),
      );
  }, []);
  return null;
}
