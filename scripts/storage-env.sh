#!/usr/bin/env bash
# Dopisuje do `.env` brakujące zmienne magazynu zdjęć (Garage, ADR 008): adres i bucket dla
# `pnpm dev` z wartościami domyślnymi oraz sekrety z losowymi wartościami.
# Nie zmienia ani nie wypisuje istniejących wartości: zmienna, która już jest w `.env`, zostaje.
#   pnpm storage:env
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=".env"
if [ ! -e "$ENV_FILE" ]; then
  # Nowy plik z sekretami: tylko dla właściciela.
  (umask 077 && touch "$ENV_FILE")
fi
# Plik bez znaku nowej linii na końcu (ręczna edycja): bez tego pierwsza dopisana zmienna
# skleiłaby się z ostatnią linią, np. `APP_TIME_ZONE=Europe/WarsawS3_ENDPOINT=…`.
if [ -s "$ENV_FILE" ] && [ -n "$(tail -c 1 "$ENV_FILE")" ]; then
  echo >> "$ENV_FILE"
fi

hex() { openssl rand -hex "$1"; }

added=()
add_if_missing() {
  local name="$1" value="$2"
  if ! grep -q "^${name}=" "$ENV_FILE"; then
    printf '%s=%s\n' "$name" "$value" >> "$ENV_FILE"
    added+=("$name")
  fi
}

# `pnpm dev` łączy się z S3 Garage na localhost (port z docker-compose.yml). W Dockerze adres
# i region ustawia docker-compose.yml.
add_if_missing S3_ENDPOINT "http://127.0.0.1:7439"
add_if_missing S3_REGION "garage"
add_if_missing S3_BUCKET "recipe-images"

# Garage: sekret RPC (32 bajty hex) i token API administracyjnego.
add_if_missing GARAGE_RPC_SECRET "$(hex 32)"
add_if_missing GARAGE_ADMIN_TOKEN "$(hex 32)"
# Klucze S3 w formacie Garage: id `GK` + 24 znaki hex, sekret 64 znaki hex.
add_if_missing S3_ADMIN_ACCESS_KEY_ID "GK$(hex 12)"
add_if_missing S3_ADMIN_SECRET_ACCESS_KEY "$(hex 32)"
add_if_missing S3_WEB_ACCESS_KEY_ID "GK$(hex 12)"
add_if_missing S3_WEB_SECRET_ACCESS_KEY "$(hex 32)"

if [ "${#added[@]}" -eq 0 ]; then
  echo "Wszystkie zmienne magazynu zdjęć są już w $ENV_FILE."
else
  echo "Dopisane do $ENV_FILE: ${added[*]}"
fi
