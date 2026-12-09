# 002. Wdrożenie: Docker Compose na lokalnym serwerze za VPN

- Status: proponowana
- Data: 2026-11-26

## Kontekst

Aplikacja jest prywatna i ma działać na własnym serwerze w sieci lokalnej, z dostępem z zewnątrz przez VPN. Panel admina w MVP nie ma logowania.

## Decyzja

- Wszystko działa w Docker Compose: `postgres`, `garage` (magazyn zdjęć S3, ADR 008), `web` (Next.js), `admin` (Next.js), oraz jednorazowe `migrate` i `garage-init`.
- Jeden wspólny `Dockerfile` w roocie (multi-stage): target `app` z `--build-arg APP=web|admin` (Next.js `output: "standalone"`, lekki obraz na Node) oraz target `migrate`. Zmiana względem pierwszej wersji ADR, która zakładała Dockerfile per aplikacja: oba byłyby identyczne.
- Dane w nazwanych wolumenach: dane Postgresa (`postgres-data`) i zdjęcia potraw w Garage (`garage-meta`, `garage-data`, ADR 008).
- Konfiguracja przez zmienne środowiskowe. `.env.example` jest w repo, a `.env` nie.
- Porty wystawiamy tylko w sieci lokalnej / VPN, nigdy publicznie.
- Migracje: jednorazowy serwis `migrate` (`prisma migrate deploy`), konfiguracja magazynu: jednorazowy `garage-init` (bucket i klucze). web i admin startują dopiero po sukcesie obu (`service_completed_successfully`).
- Porty: web 7410, admin 7411, Postgres tylko na 127.0.0.1:7432, S3 Garage tylko na 127.0.0.1:7439 (oba do developmentu).

## Konsekwencje

- Lokalnie i na serwerze działa to samo `docker compose up`. Zalecane `pnpm docker:up` (2026-12-03): to samo z `--build`, plus wersje aplikacji w etykietach obrazów (ADR 006).
- Brak autoryzacji jest akceptowalny tylko dlatego, że dostęp mają wyłącznie użytkownicy VPN. Wystawienie aplikacji na zewnątrz wymaga najpierw dodania logowania.
- PWA (service worker) wymaga HTTPS poza `localhost`, więc na serwerze potrzebny będzie certyfikat (TODO: reverse proxy, np. Caddy lub nginx, z certyfikatem wewnętrznym).

## Do ustalenia

- Reverse proxy i HTTPS w sieci VPN.
- Backup wolumenu Postgresa: ustalone 2026-12-02, codzienny zrzut bazy na osobny dysk (do wdrożenia). Kopia musi objąć też wolumeny Garage (`garage-meta`, `garage-data`) z tej samej chwili (ADR 008).
- Obraz `migrate` (~2 GB, cały workspace) do odchudzenia.
- Czy web i admin serwować z jednego proxy pod różnymi ścieżkami albo portami.

## Rozważane alternatywy

- Hosting w chmurze: niepotrzebny dla prywatnej aplikacji.
