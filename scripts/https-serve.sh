#!/usr/bin/env bash
# HTTPS w VPN (ADR 009): Tailscale na hoście wystawia web i admina pod nazwą MagicDNS maszyny
# z certyfikatem Let's Encrypt, któremu telefony ufają bez instalowania własnego CA.
# Tylko w tailnecie (`serve`, nie `funnel`). Ustawienie zostaje po restarcie (`--bg`).
#   pnpm https:serve        # web: https://<host>.ts.net/, admin: https://<host>.ts.net:8443/
#   pnpm https:serve off    # wyłącza oba wpisy (inne wpisy `tailscale serve` zostają)
# Wymaga jednorazowo: `sudo tailscale set --operator=$USER` oraz w panelu Tailscale (DNS):
# MagicDNS i HTTPS Certificates. Admin nie ma logowania: dostęp do portu 8443 ogranicz ACL-em
# Tailscale do własnych urządzeń.
# Porty aplikacji: z działających kontenerów (`docker compose port`, czyli WEB_PORT/ADMIN_PORT
# z `.env`), a bez nich ze zmiennych środowiska albo domyślne 7410/7411.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" == "off" ]]; then
  # `|| true`: brak jednego wpisu nie może zatrzymać wyłączenia drugiego.
  tailscale serve --https=443 off || true
  tailscale serve --https=8443 off || true
  tailscale serve status
  exit 0
fi

published_port() {
  docker compose port "$1" 3000 2>/dev/null | sed -n 's/.*:\([0-9]\+\)$/\1/p' | head -n 1
}
web_port="$(published_port web)"
web_port="${web_port:-${WEB_PORT:-7410}}"
admin_port="$(published_port admin)"
admin_port="${admin_port:-${ADMIN_PORT:-7411}}"

host="$(tailscale status --json | node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).Self?.DNSName?.replace(/\.$/, "") ?? ""')"
if [[ -z "$host" ]]; then
  echo "Tailscale nie podaje nazwy MagicDNS tej maszyny: włącz MagicDNS w panelu Tailscale (DNS)." >&2
  exit 1
fi

tailscale serve --bg --https=443 "http://127.0.0.1:${web_port}"
tailscale serve --bg --https=8443 "http://127.0.0.1:${admin_port}"

echo "web:   https://${host}/ → 127.0.0.1:${web_port}"
echo "admin: https://${host}:8443/ → 127.0.0.1:${admin_port}"
tailscale serve status
