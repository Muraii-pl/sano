# Wydania: wersje i changelog aplikacji

Proces deweloperski poza aplikacją (ADR 006, `docs/conventions.md#wersje-i-changelog`). Dotyczy obu aplikacji, nie ma ekranu.

## Po co

Web i admin są wdrażane jako osobne obrazy Dockera i zmieniają się niezależnie. Trzeba wiedzieć, która wersja każdej aplikacji działa na serwerze i co się w niej zmieniło, a opis zmian ma być zrozumiały dla użytkownika, po polsku. Dlatego każda aplikacja ma własny SemVer i własny `CHANGELOG.md`, a wpisy pisze się ręcznie przez Changesets ([decyzja 11](../decyzje.md)).

## Reguły

| Reguła                                                                                                                                                                                                                                                                                                    | Dlaczego                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Wersję (SemVer) i `CHANGELOG.md` mają tylko aplikacje `web` i `admin`, każda własne. Pakiety wspólne (core, domain, db, ui) nie mają wersji (ADR 006)                                                                                                                                                     | Użytkownika obchodzi, czy zmieniła się aplikacja, a nie biblioteka w środku |
| Zmiana widoczna dla użytkownika dostaje wpis (changeset) z jednym zdaniem po polsku, w tym samym commicie co zmiana. Zmiana w pakiecie wspólnym dostaje wpis dla aplikacji, na które wpływa (`docs/conventions.md#wersje-i-changelog`, `CLAUDE.md` Workflow pkt 7)                                        | Changelog opisuje efekt dla użytkownika, a nie szczegóły kodu               |
| Poziomy do 1.0: `minor` to nowa funkcja, `patch` to poprawka lub drobna zmiana wyglądu, refaktor bez zmiany zachowania bez wpisu. `major` nie używamy (`docs/conventions.md`)                                                                                                                             | Do pierwszego „stabilnego” wydania nie obiecujemy zgodności wstecz          |
| Start od `0.1.0` i wpis „stan wyjściowy MVP” (`apps/web/CHANGELOG.md`, `apps/admin/CHANGELOG.md`)                                                                                                                                                                                                         | Historia zaczyna się od tego, co już działa                                 |
| Wydanie to osobny krok: podbicie wersji i changelogu, commit, tagi `@sano/web@X.Y.Z` i `@sano/admin@X.Y.Z` (ADR 006)                                                                                                                                                                                      | Wersja zmienia się tylko przy świadomym wydaniu, nie przy każdym commicie   |
| Wersja jest widoczna w aplikacji (admin: górny pasek, web: dół `/profil`) i w etykiecie obrazu Dockera, wpisywanej przez `pnpm docker:up`. Przy zwykłym `docker compose up --build` etykieta ma wartość `unknown`, a niezgodność wersji z `package.json` przerywa build (ADR 006, `scripts/docker-up.sh`) | Z ekranu i z serwera da się sprawdzić, co działa                            |

## UC-D1. Wydanie nowej wersji aplikacji web i/lub admin

- Aktor: deweloper (z linii poleceń, nie ma ekranu). Cel: każda aplikacja ma własną wersję SemVer i changelog dla użytkownika, a numer widać w działającej aplikacji i w obrazie Dockera.
- Warunki wstępne: zmiana widoczna dla użytkownika jest w working tree; repo bez GitHuba (stąd Changesets, a nie release-please). Zależności zainstalowane (`@changesets/cli` w `package.json`).
- Scenariusz główny:
  1. Razem ze zmianą: `pnpm changeset add --minor @sano/web -m "Lista zakupów z planu tygodnia."` (kilka aplikacji: `--minor @sano/web --patch @sano/admin`). Powstaje `.changeset/<losowa-nazwa>.md`: frontmatter `"@sano/web": minor` plus jedno zdanie po polsku. Plik można napisać ręcznie.
  2. Po `git add`, przed commitem: `pnpm release:status` (`changeset status --verbose`). Pokazuje, które aplikacje dostaną jaką wersję. Kod wyjścia 1 = `apps/*` zmieniły się względem `master` bez changesetu.
  3. Wydanie: `pnpm release:version` (`changeset version`): podbija `version` w `apps/*/package.json`, dopisuje na górę `apps/*/CHANGELOG.md` i usuwa zużyte pliki z `.changeset/` (zostaje `config.json` i `README.md`).
  4. Przegląd changelogu i commit `chore: release`.
  5. `pnpm release:tag` (`changeset tag`): tagi git `@sano/web@X.Y.Z` i `@sano/admin@X.Y.Z` (działa, bo `privatePackages: { version: true, tag: true }`).
  6. Wdrożenie: `pnpm docker:up` (`scripts/docker-up.sh`): czyta wersje z `package.json` obu aplikacji, eksportuje `WEB_VERSION` i `ADMIN_VERSION`, robi `docker compose up -d --build` (dodatkowe argumenty idą dalej, np. `pnpm docker:up web`). Compose przekazuje je jako `APP_VERSION` (`${WEB_VERSION:-unknown}`).
- Scenariusze alternatywne i ograniczenia:
  - **Zmiana bez wydania** (refaktor): `pnpm changeset add --empty`, żeby `release:status` przestał się upominać.
  - **`release:status` nie widzi**: nowych plików przed `git add` (porównuje śledzone pliki z `master`), zmian tylko w `packages/*` (nie są wersjonowane) ani zmian już zacommitowanych na `master`. To przypomnienie, a nie gwarancja (ADR 006, „Konsekwencje”).
  - **Changeset tylko z pakietem** (np. samo `"@sano/core": minor`): przechodzi bez błędu, ale niczego nie wydaje, bo `packages/*` są w `ignore` w `.changeset/config.json`. Zmiana w `core`, `domain` albo `ui` wymaga changesetu dla aplikacji, na które wpływa.
  - **Changeset z aplikacją i pakietem w jednym pliku**: błąd w `release:status` i `release:version` (Changesets nie pozwala mieszać pakietów z `ignore` z wersjonowanymi). Dlatego zalecane jest `changeset add --minor @sano/web -m …`, które odrzuca nazwy z `packages/*`.
  - **Zwykłe `docker compose up --build`** (bez skryptu): `APP_VERSION` = `unknown`, więc etykieta obrazu mówi `unknown`. Sama aplikacja nadal pokazuje właściwą wersję, bo bierze ją z `package.json` w `next build`, a nie z argumentu Dockera.
  - **Niezgodność wersji w Dockerze**: gdy `APP_VERSION` jest inna niż `unknown` i różni się od `apps/<APP>/package.json`, build kończy się komunikatem „APP_VERSION=… nie zgadza się z apps/<APP>/package.json” (`Dockerfile`, etap `build`, po `next build`, żeby zmiana argumentu nie unieważniała cache buildu).
  - **Stara wersja w `pnpm dev`**: `next.config.ts` jest czytany raz, więc po `release:version` działający dev pokazuje starą wersję do restartu.
  - **Brak `APP_VERSION` w środowisku**: `APP_VERSION` w `app-version.ts` ma zapas `"dev"`; w praktyce `next.config.ts` zawsze ją ustawia (też w dev).
  - Changelog ma angielskie nagłówki („Minor Changes”) i skrót commita przed zdaniem: domyślny generator Changesets, przyjęte świadomie.
- Wynik: nowa `version` w `package.json` aplikacji, wpis w `CHANGELOG.md`, tag git, obraz z etykietami OCI `org.opencontainers.image.title=sano-<app>` i `org.opencontainers.image.version`. Aktualne wersje: `version` w `apps/*/package.json` i `git tag --list '@sano/*'`; wpisy czekające na następne wydanie: pliki w `.changeset/` albo `pnpm release:status`.

## Gdzie widać wersję

| Miejsce                    | Jak                                                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Web, `/profil`, dół strony | „Sano v0.1.0”; dla czytnika ekranu „Sano wersja 0.1.0” (`sr-only` „wersja ”, „v” z `aria-hidden`)                           |
| Admin, górny pasek         | „Sano, panel admina v0.1.0”, ta sama technika                                                                               |
| Web, adres service workera | `/sw.js?v=<wersja>-<build>` (karta Network w przeglądarce); cache `sano-web-<wersja>-<build>` w Application → Cache Storage |
| Obraz Dockera              | `docker inspect` → etykieta `org.opencontainers.image.version`                                                              |
| `CHANGELOG.md` i tag git   | `apps/web/CHANGELOG.md`, `apps/admin/CHANGELOG.md`; `@sano/web@X.Y.Z`                                                       |

## Gdzie w kodzie

| Funkcja                                                                                      | Gdzie                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skrypty `changeset`, `release:status`, `release:version`, `release:tag`, `docker:up`         | `package.json` (root)                                                                                                                                                                                                                                                                                                  |
| Konfiguracja: `baseBranch: master`, `ignore` pakietów, `privatePackages`, `format: prettier` | `.changeset/config.json`                                                                                                                                                                                                                                                                                               |
| Wersja z `package.json` do kodu                                                              | `apps/{web,admin}/next.config.ts`: `readFileSync(package.json)` → `env: { APP_VERSION: version }` (wartość wstawiana w czasie buildu)                                                                                                                                                                                  |
| Odczyt w UI                                                                                  | `apps/{web,admin}/src/features/app-version/app-version.ts` (`APP_VERSION = process.env.APP_VERSION ?? "dev"`)                                                                                                                                                                                                          |
| Wersja i build do service workera (PWA, ADR 009)                                             | `apps/web/next.config.ts`: `process.env.SANO_BUILD_ID ??= Date.now().toString(36)` → `env.APP_BUILD_ID`; `apps/web/src/features/pwa/service-worker-registration.tsx` (`SW_VERSION`), `apps/web/public/sw.js` (`CACHE`). Każdy build = nowy SW i cache, nawet bez podbicia wersji; `/sw.js` z `Cache-Control: no-cache` |
| Wyświetlenie                                                                                 | `apps/web/src/app/profil/page.tsx`, `apps/admin/src/app/layout.tsx`                                                                                                                                                                                                                                                    |
| Sprawdzenie zgodności i etykiety OCI                                                         | `Dockerfile` (`ARG APP_VERSION=unknown`, `RUN test …`, `LABEL`)                                                                                                                                                                                                                                                        |
| Przekazanie wersji do buildu                                                                 | `docker-compose.yml` (`args.APP_VERSION`), `scripts/docker-up.sh`                                                                                                                                                                                                                                                      |
| Zasady dla zespołu                                                                           | `docs/conventions.md#wersje-i-changelog`, `docs/decisions/006-app-versioning.md`                                                                                                                                                                                                                                       |

## Na rozmowie

- Porównałem trzy podejścia: changelog z commitów (git-cliff), release-please i jedną wspólną wersję. Wybrałem Changesets, bo commity są po angielsku i nie mówią, której aplikacji dotyczą, a release-please wymaga GitHuba (historia STAR 4 w [rozmowie](../rozmowa.md)).
- Wersja jest wstawiana do kodu przy buildzie, więc w runtime nie ma odczytu pliku, a sprawdzenie w `Dockerfile` pilnuje, żeby etykieta obrazu nie kłamała.
- Słabość: proces wymaga dyscypliny, a `release:status` to tylko przypomnienie.
- Przykład z praktyki: zdjęcia potraw dostały dwa wpisy `minor`, po jednym dla każdej aplikacji, z innym opisem: admin „dodawanie, podmiana i usuwanie zdjęcia”, web „zdjęcie na ekranie przepisu i miniatury”. Wspólny kod i magazyn nie mają wersji, a każdy użytkownik czyta tylko to, co jego dotyczy. Wdrożenie wymaga dodatkowego kontenera (Garage), czego changelog nie opisuje, bo to zmiana infrastruktury ([wdrożenie](../przeglad.md#wdrożenie)).
- Wersja web trafia też do adresu service workera (`/sw.js?v=<wersja>-<build>`), więc każdy build instaluje telefonom nowy service worker i nowe ikony, nawet bez podbicia wersji. Koszt: telefon pobiera stronę „Brak połączenia” od nowa po każdym wdrożeniu ([decyzja 14](../decyzje.md), ADR 009).
