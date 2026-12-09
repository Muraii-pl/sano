#!/bin/sh
# Jednorazowa konfiguracja Garage (usługa `garage-init`, ADR 008). Idempotentna: każde
# uruchomienie sprawdza stan i dopisuje tylko to, czego brakuje.
#   - bucket `$S3_BUCKET`,
#   - klucz admina (odczyt i zapis) i klucz web (tylko odczyt) z `.env`.
# Klucze importujemy, zamiast generować, żeby ich wartości były w `.env` i przetrwały
# odtworzenie wolumenu. Obraz Garage nie ma powłoki, dlatego skrypt działa w obrazie z curl
# i rozmawia z API administracyjnym (v2) po sieci Compose.
set -eu

API="http://garage:3903"
AUTH="Authorization: Bearer ${GARAGE_ADMIN_TOKEN}"

api() {
  # api METODA OPERACJA [JSON]: wywołanie /v2/<OPERACJA>, odpowiedź na stdout, błąd HTTP = kod 22.
  if [ -n "${3:-}" ]; then
    curl -fsS -X "$1" -H "$AUTH" -H "Content-Type: application/json" -d "$3" "$API/v2/$2"
  else
    curl -fsS -X "$1" -H "$AUTH" "$API/v2/$2"
  fi
}

json_id() {
  # Pierwsze pole "id" z odpowiedzi (obraz nie ma jq): każde pole JSON w osobnej linii,
  # więc `head` bierze pierwsze wystąpienie, a nie ostatnie w linii.
  tr ',{}' '\n\n\n' | sed -n 's/^ *"id" *: *"\([0-9a-f]*\)".*/\1/p' | head -n 1
}

echo "Czekam na Garage..."
i=0
until curl -fsS "$API/health" > /dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -ge 60 ]; then
    echo "Garage nie odpowiada po 60 s" >&2
    exit 1
  fi
  sleep 1
done

bucket_id="$(api GET "GetBucketInfo?globalAlias=${S3_BUCKET}" 2> /dev/null | json_id || true)"
if [ -z "$bucket_id" ]; then
  echo "Zakładam bucket ${S3_BUCKET}"
  bucket_id="$(api POST CreateBucket "{\"globalAlias\":\"${S3_BUCKET}\"}" | json_id)"
fi
if [ -z "$bucket_id" ]; then
  echo "Nie udało się odczytać id bucketu ${S3_BUCKET}" >&2
  exit 1
fi

ensure_key() {
  # ensure_key NAZWA ID SEKRET ODCZYT ZAPIS
  # Istniejącego klucza nie importujemy ponownie, więc zmiana samego sekretu w `.env` nie dotrze
  # do Garage (aplikacje dostaną SignatureDoesNotMatch). Zmiana sekretu = nowe ID klucza (ADR 008).
  if ! api GET "GetKeyInfo?id=$2" > /dev/null 2>&1; then
    echo "Importuję klucz $1"
    api POST ImportKey "{\"name\":\"$1\",\"accessKeyId\":\"$2\",\"secretAccessKey\":\"$3\"}" > /dev/null
  fi
  # Allow tylko dodaje uprawnienia: to, czego klucz mieć nie powinien, odbieramy jawnie (np. zapis
  # nadany kiedyś ręcznie kluczowi web). Uprawnień właściciela bucketu nie ma żaden klucz.
  perms() { echo "{\"bucketId\":\"${bucket_id}\",\"accessKeyId\":\"$1\",\"permissions\":$2}"; }
  api POST AllowBucketKey "$(perms "$2" "{\"read\":$4,\"write\":$5,\"owner\":false}")" > /dev/null
  deny_write=false
  if [ "$5" = false ]; then deny_write=true; fi
  api POST DenyBucketKey "$(perms "$2" "{\"read\":false,\"write\":${deny_write},\"owner\":true}")" > /dev/null
}

ensure_key sano-admin "$S3_ADMIN_ACCESS_KEY_ID" "$S3_ADMIN_SECRET_ACCESS_KEY" true true
ensure_key sano-web "$S3_WEB_ACCESS_KEY_ID" "$S3_WEB_SECRET_ACCESS_KEY" true false

echo "Garage gotowy: bucket ${S3_BUCKET}, klucze sano-admin (odczyt i zapis), sano-web (odczyt)"
