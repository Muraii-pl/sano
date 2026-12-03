import { execFileSync } from "node:child_process";
import os from "node:os";

/**
 * `allowedDevOrigins` dla `next dev` obu aplikacji (i każdej kolejnej, np. Storybooka).
 * Next 16 dev blokuje zasoby deweloperskie (chunki, HMR) dla hostów innych niż `localhost`:
 * strona się wyświetla, ale nie działa żaden komponent kliencki (tasks/lessons.md).
 * Dopuszczamy `127.0.0.1`, adresy IPv4 interfejsów tej maszyny (LAN/VPN), jej nazwę hosta
 * (też `.local`, mDNS) i pełną nazwę MagicDNS z Tailscale, jeśli Tailscale jest zainstalowany.
 * W buildzie produkcyjnym pusta lista: ustawienie dotyczy tylko dev, a `tailscale` nie jest
 * wtedy wołany.
 */
export function devOrigins(): string[] {
  if (process.env.NODE_ENV === "production") return [];
  const localIPv4Addresses = Object.values(os.networkInterfaces())
    .flat()
    .filter((iface) => iface?.family === "IPv4" && !iface.internal)
    .map((iface) => iface!.address);
  return [
    "127.0.0.1",
    ...localIPv4Addresses,
    os.hostname(),
    `${os.hostname()}.local`,
    ...tailscaleDnsName(),
  ];
}

function tailscaleDnsName(): string[] {
  try {
    const status = JSON.parse(
      // Brak programu kończy się od razu (ENOENT); zawieszony demon najwyżej po 1 s.
      execFileSync("tailscale", ["status", "--json"], { encoding: "utf8", timeout: 1000 }),
    ) as { Self?: { DNSName?: string } };
    const dnsName = status.Self?.DNSName?.replace(/\.$/, "");
    return dnsName ? [dnsName] : [];
  } catch {
    return [];
  }
}
