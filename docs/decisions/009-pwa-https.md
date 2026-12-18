# 009. PWA web: ręczny service worker, strona offline, HTTPS przez Tailscale

- Status: przyjęta
- Data: 2026-12-09

## Kontekst

Web ma działać na telefonie jak aplikacja: ikona na ekranie początkowym, start bez paska przeglądarki. Service worker działa tylko na `localhost` albo po HTTPS. ADR 002 zostawił reverse proxy i HTTPS do ustalenia. Serwer to laptop w tailnecie Tailscale (VPN), a telefony łączą się przez Tailscale. Strony web renderuje serwer z bazy (plan dnia, przepisy). Pełny tryb offline tygodnia (dane w IndexedDB, kolejka zmian, synchronizacja) to osobne zadanie, które zmieni decyzję „porcje liczy serwer” i dostanie własny ADR.

## Decyzja

1. **Manifest i ikony z konwencji Next:** `app/manifest.ts` (`display: "standalone"`, `lang: "pl"`, kolory `THEME_COLOR`), `app/icon.svg` jako jedno źródło ikony, a `pnpm pwa:icons` (`apps/web/scripts/pwa-icons.mts`, `sharp` jako devDependency web, żeby zależność nie zmieniała rozwiązania `next` w innych pakietach) generuje z niego PNG 192 i 512 (cele „any” i „maskable” z tego samego pliku, bo znak mieści się w strefie po przycięciu do koła), `apple-icon.png` (iOS, bez przezroczystości) i `favicon.ico`. Wynik jest w repo. Admin dostaje tylko własną ikonę karty („S” z podpisem „admin”), bez PWA.
2. **Service worker pisany ręcznie** (`apps/web/public/sw.js`), bez Serwista. `@serwist/next` jest pluginem webpacka, a `@serwist/turbopack` jest nowy. Przy tym zakresie SW ma kilkadziesiąt linii, więc biblioteka dałaby tylko zależność. Wrócimy do niej przy trybie offline tygodnia, jeśli będzie potrzebna.
3. **Minimalny cache:** strony (nawigacje) zawsze z sieci. Bez sieci SW podaje zapisaną stronę `/offline` („Brak połączenia”) pod tym samym adresem, więc „Spróbuj ponownie” (`location.reload()`) otwiera stronę, której zabrakło. Przy instalacji SW zapisuje pliki `/_next/static/…` z HTML `/offline` (JS, CSS, fonty z preloadu), fonty z `url(…)` w jej CSS (adresy względne, rozwiązywane względem pliku CSS) i ikony, a sam HTML `/offline` na końcu, żeby nieudana instalacja nie zostawiła strony bez jej plików. Planu ani przepisów nie trzyma, więc nigdy nie pokazuje nieaktualnych danych. Nawigacja kliencka bez sieci kończy się twardą nawigacją, a więc też stroną offline. Za brak sieci SW uznaje też brak nagłówków odpowiedzi w 10 s (uśpiony serwer: telefon czekałby na timeout TCP) oraz 502/503/504 od `tailscale serve` (kontener web nie działa). Limit czasu kasuje się po nagłówkach, bo strony dosyłają treść strumieniem. Server Actions bez zmian.
4. **Wersja i build w adresie SW:** `/sw.js?v=<wersja web>-<build>` (rejestracja w `features/pwa`, tylko w buildzie produkcyjnym, `updateViaCache: "none"`, a `/sw.js` z `Cache-Control: no-cache`). Identyfikator builda (`APP_BUILD_ID`) ustawia `next.config.ts` raz na build (czas builda w base36, przekazany procesom roboczym przez `process.env`). Każdy build = nowy SW i nowy cache `sano-web-<wersja>-<build>`, więc nowa strona offline i nowe ikony docierają bez podbijania wersji. `skipWaiting` + `clients.claim` przejmują strony od razu, a `activate` usuwa stare cache. W `next dev` rejestracja wyrejestrowuje SW, który został po buildzie produkcyjnym na tym samym adresie.
5. **HTTPS przez `tailscale serve` na hoście**, nie przez proxy w Compose: web `https://<host>.ts.net/` (443 → 7410), admin `https://<host>.ts.net:8443/` (8443 → 7411), tylko w tailnecie (`serve`, nie `funnel`). Polecenia: `pnpm https:serve` i `pnpm https:serve off` (`scripts/https-serve.sh`). Certyfikat Let's Encrypt wystawia i odnawia Tailscale, a telefony ufają mu bez instalowania własnego CA. Jednorazowo trzeba włączyć MagicDNS i HTTPS Certificates w panelu Tailscale oraz `sudo tailscale set --operator=$USER`. Server Actions działają za tym proxy bez `serverActions.allowedOrigins`.

## Konsekwencje

- Aplikację można zainstalować na Androidzie (Chrome) i iOS (Safari, „Do ekranu początkowego”). Sprawdzone na telefonie 2026-12-09.
- Każdy build (np. `pnpm docker:up`) instaluje telefonom nowy SW i pobiera stronę offline z plikami od nowa (kilkaset KB), także gdy nic się w niej nie zmieniło.
- Strona offline pokazuje się też przy wyłączonym serwerze albo kontenerze, a jej tekst o tym mówi. Odpowiedź wolniejsza niż 10 s do nagłówków też kończy się stroną offline.
- Wyłącznik awaryjny: podmienić `sw.js` na wersję, która w `activate` usuwa cache i woła `self.registration.unregister()`.
- Porty HTTP 7410 i 7411 w LAN zostają i działają, ale bez SW (poza `localhost` wymaga HTTPS). Ciasteczka profilu nie mają `Secure`, żeby dostęp po HTTP dalej działał.
- Admin bez logowania jest osiągalny pod `:8443` z każdego urządzenia w tailnecie, także z węzłów udostępnionych innym osobom. Dostęp do portu 8443 trzeba ograniczyć ACL-em Tailscale (do własnych urządzeń lub użytkownika). Na przyszłość: `tailscale serve` dodaje nagłówki `Tailscale-User-Login`, z których da się zbudować prostą autoryzację admina.
- Proxy zależy od Tailscale na hoście: inny serwer albo inny VPN wymaga innego reverse proxy (np. Caddy w Compose z własnym CA).
- Pierwsze żądanie po wystawieniu certyfikatu trwa kilkadziesiąt sekund.
- `scripts/https-serve.sh` bierze porty z działających kontenerów (`docker compose port`), więc zmiana `WEB_PORT` / `ADMIN_PORT` w `.env` wymaga ponownego `pnpm https:serve` po `pnpm docker:up`.

- Tryb offline tygodnia (ADR 011): dane planu trzyma strona w IndexedDB, nie SW. SW dalej nie zapisuje stron ani danych poza `/offline` i jej plikami, a strona `/offline` rysuje widok offline z migawki.

## Rozważane alternatywy

- **Serwist** (`@serwist/turbopack` albo `@serwist/next` z buildem webpackiem): odrzucony przy obecnym zakresie (punkt 2).
- **Cache ostatnio oglądanych stron (network-first dla HTML):** odrzucony. Pokazywałby nieaktualny plan bez informacji, że jest nieaktualny, a tryb offline tygodnia i tak zastąpi go danymi w IndexedDB.
- **Caddy albo nginx w Compose z wewnętrznym CA:** każdy telefon musiałby zainstalować certyfikat główny (na iOS kilka kroków w ustawieniach). Tailscale daje publicznie zaufany certyfikat bez tego.
- **Własny przycisk instalacji (`beforeinstallprompt`):** pominięty. Nie działa na iOS, a Next go nie zaleca.
