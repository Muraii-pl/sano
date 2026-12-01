import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";

// Monorepo: wspólny `.env` leży w roocie repo, a Next.js sam czyta tylko katalog aplikacji.
// W Dockerze zmienne przychodzą ze środowiska kontenera, a brak pliku nie jest błędem.
// forceReload: Next wczytał już env z katalogu aplikacji, a bez tej flagi zwróciłby to z cache.
loadEnvConfig(
  path.resolve(import.meta.dirname, "../.."),
  process.env.NODE_ENV !== "production",
  undefined,
  true,
);

// Dev z innego urządzenia (LAN/VPN): Next blokuje zasoby deweloperskie (chunki, HMR) dla hostów
// innych niż localhost. Dopuszczamy adresy IPv4 interfejsów tej maszyny, jej nazwę hosta (też .local)
// i pełną nazwę MagicDNS z Tailscale (np. laptop.tailnet.ts.net), jeśli Tailscale jest zainstalowany.
const localIPv4Addresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((iface) => iface?.family === "IPv4" && !iface.internal)
  .map((iface) => iface!.address);

function tailscaleDnsName(): string[] {
  if (process.env.NODE_ENV === "production") return [];
  try {
    const status = JSON.parse(
      execFileSync("tailscale", ["status", "--json"], { encoding: "utf8", timeout: 2000 }),
    ) as { Self?: { DNSName?: string } };
    const dnsName = status.Self?.DNSName?.replace(/\.$/, "");
    return dnsName ? [dnsName] : [];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    ...localIPv4Addresses,
    os.hostname(),
    `${os.hostname()}.local`, // mDNS (Avahi/Bonjour) w sieci lokalnej
    ...tailscaleDnsName(),
  ],
  // Docker: samodzielny serwer; tracing od roota monorepo, żeby objąć packages/*.
  output: "standalone",
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
