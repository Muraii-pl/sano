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
- Migracje: jednorazowy serwis `migrate` (`prisma migrate deploy`). Obraz `migrate` (od 2026-12-16, 836 MB zamiast 2,07 GB) ma tylko pakiet `@sano/db` z `pnpm deploy` (z devDependencies, bo tam jest CLI `prisma`) na czystym Node z `openssl`, bez pnpm i reszty workspace. Konfiguracja magazynu: jednorazowy `garage-init` (bucket i klucze). web i admin startują dopiero po sukcesie obu (`service_completed_successfully`).
- Porty: web 7410, admin 7411, Postgres tylko na 127.0.0.1:7432, S3 Garage tylko na 127.0.0.1:7439 (oba do developmentu).

## Konsekwencje

- Lokalnie i na serwerze działa to samo `docker compose up`. Zalecane `pnpm docker:up` (2026-12-03): to samo z `--build`, plus wersje aplikacji w etykietach obrazów (ADR 006).
- Brak autoryzacji jest akceptowalny tylko dlatego, że dostęp mają wyłącznie użytkownicy VPN. Wystawienie aplikacji na zewnątrz wymaga najpierw dodania logowania.
- PWA (service worker) wymaga HTTPS poza `localhost`. Ustalone 2026-12-09 (ADR 009): `tailscale serve` na hoście z certyfikatem Let's Encrypt od Tailscale, web na 443, admin na 8443, bez proxy w Compose.

## Do ustalenia

- Backup wolumenu Postgresa: ustalone 2026-12-02, codzienny zrzut bazy na osobny dysk (do wdrożenia). Kopia musi objąć też wolumeny Garage (`garage-meta`, `garage-data`) z tej samej chwili (ADR 008).
- Obraz `migrate`: ustalone 2026-12-16, `pnpm deploy` samego `@sano/db` (2,07 GB → 836 MB). Mniejszy obraz wymagałby przeniesienia `prisma` i `dotenv` do `dependencies` (zysk ok. 50–80 MB), więc nie robimy tego.

## Rozważane alternatywy

- Hosting w chmurze: niepotrzebny dla prywatnej aplikacji.
