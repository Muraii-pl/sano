# 006. Osobne wersje web i admin przez Changesets

- Status: przyjęta
- Data: 2026-12-03

## Kontekst

`@sano/web` i `@sano/admin` wdrażamy jako osobne obrazy Dockera (ADR 002), ale do tej pory nie było wiadomo, która wersja działa na serwerze ani co się w niej zmieniło. Pole `version` w `package.json` aplikacji stało na `0.1.0` i nic go nie używało. Repo jest tylko lokalne (bez GitHuba), a commity to Conventional Commits po angielsku, często bez zakresu (`feat:`) albo z zakresem pakietu (`feat(core)`), który nie mówi, której aplikacji dotyczy zmiana.

Chcemy, żeby każda aplikacja miała własną wersję (SemVer) i własny `CHANGELOG.md` dla użytkownika, a wersja była widoczna w działającej aplikacji i w obrazie Dockera.

## Decyzja

1. **Changesets (`@changesets/cli`).** Zmiana widoczna dla użytkownika dostaje plik `.changeset/<nazwa>.md`: które aplikacje i jaki poziom (`"@sano/web": minor`) oraz jedno zdanie po polsku do changelogu. Wydanie to `pnpm release:version` (podbija wersje i dopisuje `CHANGELOG.md`), commit, potem `pnpm release:tag` (tagi `@sano/web@X.Y.Z`, `@sano/admin@X.Y.Z`).
2. **Wersjonujemy tylko aplikacje.** `packages/*` (`core`, `domain`, `db`, `ui`) są w `ignore` w `.changeset/config.json`: nie mają wersji ani changelogów. Zmiana w pakiecie dostaje changeset dla aplikacji, na które wpływa. `privatePackages: { version: true, tag: true }`, bo wszystkie pakiety są `private` i nic nie idzie do npm.
3. **Start od `0.1.0`** dla obu aplikacji, z wpisem „stan wyjściowy MVP” w `CHANGELOG.md`. Tagi `@sano/web@0.1.0` i `@sano/admin@0.1.0` stawia `pnpm release:tag` po pierwszym commicie z tą zmianą. Do 1.0 zostajemy na `0.x` (reguły SemVer w `docs/conventions.md`).
4. **Wersja w aplikacji:** `next.config.ts` (przez wspólne `scripts/next-config-base.ts`) czyta `version` z `package.json` aplikacji i wystawia `env.APP_VERSION` (wpisane w kod przy buildzie). Admin pokazuje ją w górnym pasku, web na dole strony `/profil`.
5. **Wersja w obrazie Dockera:** etykiety OCI `org.opencontainers.image.title` i `org.opencontainers.image.version`. Ustawia je `pnpm docker:up` (`scripts/docker-up.sh`), który czyta wersje z `package.json` i przekazuje je do compose. Dockerfile przerywa build, gdy podana wersja nie zgadza się z `package.json`.

## Konsekwencje

- Changeset to dyscyplina, łatwo o nim zapomnieć. `pnpm release:status` kończy się kodem 1, gdy `apps/*` zmieniły się względem `master` bez changesetu; zmiana bez wydania dostaje `pnpm changeset add --empty`.
- `release:status` porównuje śledzone pliki z `master`: nie widzi nowych plików przed `git add`, zmian tylko w `packages/*` ani zmian już zacommitowanych na `master`. To przypomnienie, nie gwarancja.
- Ręczny changeset wymieniający tylko `packages/*` przechodzi bez błędu, ale niczego nie wydaje, a aplikacja razem z pakietem w jednym pliku kończy się błędem. Dlatego zalecany jest `pnpm changeset add --minor @sano/web -m "…"` (bez pytań, odrzuca nazwy z `packages/*`).
- Domyślny generator changelogu: angielskie nagłówki (`### Minor Changes`) i skrót commita przed zdaniem. Przyjęte świadomie; własny generator (bez skrótu) dodamy, jeśli zacznie przeszkadzać. Nagłówków nie da się zmienić bez większej ingerencji w Changesets.
- `format: "prettier"` w configu: wygenerowane `CHANGELOG.md` przechodzą `pnpm format:check`.
- Zwykłe `docker compose up --build` działa jak dotąd, ale obraz ma wtedy wersję `unknown`. Wersję w etykiecie daje tylko `pnpm docker:up`.
- Wersję w `package.json` zmienia tylko `pnpm release:version`, nie ręczna edycja.

## Rozważane alternatywy

- **Changelog z commitów (git-cliff, conventional-changelog):** odrzucone, bo wpisy byłyby techniczne i po angielsku, a commit `feat:` albo `feat(core)` nie mówi, której aplikacji dotyczy.
- **release-please:** odrzucone, bo wymaga GitHuba (pull requesty wydań), a repo jest lokalne.
- **Jedna wspólna wersja monorepo:** odrzucone, bo web i admin zmieniają się niezależnie i są osobno wdrażane; wspólny numer nie mówiłby, czy dana aplikacja się zmieniła.
