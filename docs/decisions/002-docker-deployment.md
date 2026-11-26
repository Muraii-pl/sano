# 002. Wdrożenie: Docker Compose na lokalnym serwerze za VPN

- Status: proponowana
- Data: 2026-11-26

## Kontekst
Aplikacja jest prywatna i ma działać na własnym serwerze w sieci lokalnej, z dostępem z zewnątrz przez VPN. Panel admina w MVP nie ma logowania.

## Decyzja
- Wszystko działa w Docker Compose: `postgres`, `web` (Next.js), `admin` (Next.js).
- Każda aplikacja ma własny `Dockerfile` (multi-stage, Next.js `output: "standalone"` → lekki obraz runtime na Node).
- Dane w nazwanych wolumenach: dane Postgresa i zdjęcia przepisów.
- Konfiguracja przez zmienne środowiskowe. `.env.example` jest w repo, a `.env` nie.
- Porty wystawiamy tylko w sieci lokalnej / VPN, nigdy publicznie.
- Migracje bazy uruchamiane osobnym jednorazowym serwisem / komendą z `packages/db`, nie przy starcie każdej aplikacji (TODO: dopracować).

## Konsekwencje
- Lokalnie i na serwerze działa to samo `docker compose up`.
- Brak autoryzacji jest akceptowalny tylko dlatego, że dostęp mają wyłącznie użytkownicy VPN. Wystawienie aplikacji na zewnątrz wymaga najpierw dodania logowania.
- PWA (service worker) wymaga HTTPS poza `localhost`, więc na serwerze potrzebny będzie certyfikat (TODO: reverse proxy, np. Caddy lub nginx, z certyfikatem wewnętrznym).

## Do ustalenia
- Reverse proxy i HTTPS w sieci VPN.
- Backup wolumenu Postgresa.
- Czy web i admin serwować z jednego proxy pod różnymi ścieżkami albo portami.

## Rozważane alternatywy
- Hosting w chmurze: niepotrzebny dla prywatnej aplikacji.
