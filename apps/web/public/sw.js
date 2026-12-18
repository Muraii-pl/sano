/*
 * Service worker aplikacji web (PWA, ADR 009). Pisany ręcznie, bez biblioteki: robi niewiele.
 * - Strony (nawigacje) zawsze z sieci. Bez sieci: zapisana strona `/offline` pod adresem, o który
 *   prosił użytkownik. Jej widok offline (ADR 011) sam rysuje plan, przepis albo listę zakupów
 *   z danych w IndexedDB. SW nie trzyma stron ani danych: migawkę i kolejkę zmian zapisuje
 *   i wysyła strona (`/offline/dane`, `/offline/zmiany` nie przechodzą przez SW).
 *   „Bez sieci” to też: brak odpowiedzi w NETWORK_TIMEOUT_MS (uśpiony serwer, telefon czeka
 *   na timeout TCP) i 502/503/504 od `tailscale serve`, gdy kontener web nie działa.
 * - Przy instalacji zapisuje `/offline` z jej zasobami (`/_next/static/…` z HTML: JS, CSS, fonty
 *   z preloadu; fonty z `url(…)` w CSS) i ikony, żeby strona offline wyglądała jak aplikacja.
 *   Te pliki mają hash w nazwie, więc podajemy je z cache. Widok offline nie ładuje kodu
 *   dynamicznie (`import()`), więc wszystko, czego potrzebuje, jest w HTML strony.
 * - Wersja w adresie (`/sw.js?v=<wersja>-<build>`, rejestracja w `features/pwa`): każdy build
 *   = nowy SW i nowy cache, a stare cache usuwa `activate`. `skipWaiting` + `clients.claim`:
 *   nowy SW przejmuje strony od razu. Dane offline są poza cache SW (IndexedDB, z wersją formatu
 *   `OFFLINE_SCHEMA_VERSION`), więc nowy build ich nie kasuje, a kolejka zmian wysyła się dalej.
 * Wyłącznik awaryjny: podmienić ten plik na wersję, która w `activate` woła
 * `self.registration.unregister()` i usuwa cache.
 */

const VERSION = new URL(self.location.href).searchParams.get("v") ?? "dev";
const CACHE_PREFIX = "sano-web-";
const CACHE = `${CACHE_PREFIX}${VERSION}`;
const OFFLINE_URL = "/offline";
const ICONS = ["/icons/icon-192.png", "/icons/icon-512.png"];
const STATIC_PREFIX = "/_next/static/";
const STATIC_ASSET = /\/_next\/static\/[^"'\s)\\]+/g;
const CSS_URL = /url\(\s*["']?([^"')]+)["']?\s*\)/g;
/** Po tym czasie bez nagłówków odpowiedzi pokazujemy stronę offline. */
const NETWORK_TIMEOUT_MS = 10_000;
/** Odpowiedzi proxy (`tailscale serve`), gdy serwer aplikacji nie działa. */
const PROXY_ERRORS = new Set([502, 503, 504]);

self.addEventListener("install", (event) => {
  event.waitUntil(precacheOfflinePage().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkOrOffline(request));
    return;
  }
  if (url.pathname.startsWith(STATIC_PREFIX) || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request, { cacheName: CACHE }).then((cached) => cached ?? fetch(request)),
    );
  }
});

/**
 * Nawigacja z sieci. Limit czasu dotyczy tylko oczekiwania na nagłówki: po ich nadejściu timer
 * jest kasowany, bo strony z Cache Components dosyłają treść strumieniem i przerwanie
 * w trakcie uciąłby stronę.
 */
async function networkOrOffline(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
  try {
    const response = await fetch(request, { signal: controller.signal });
    return PROXY_ERRORS.has(response.status) ? offlinePage() : response;
  } catch {
    return offlinePage();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Zapisuje `/offline` i wszystko, czego potrzebuje do wyświetlenia. HTML trafia do cache na końcu,
 * dopiero gdy są jego pliki: nieudana instalacja nie zostawia strony bez stylów i skryptów.
 */
async function precacheOfflinePage() {
  const cache = await caches.open(CACHE);
  const page = await fetch(OFFLINE_URL, { cache: "no-store" });
  if (!page.ok) throw new Error(`Nie można pobrać ${OFFLINE_URL}: ${page.status}`);
  const html = await page.clone().text();

  const assets = new Set(html.match(STATIC_ASSET) ?? []);
  await cache.addAll([...assets, ...ICONS]);
  // Fonty (next/font) są w CSS jako `url(../media/…)`, względem pliku CSS. W HTML są tylko te
  // z preloadem.
  const fonts = new Set();
  for (const asset of [...assets].filter((path) => path.endsWith(".css"))) {
    const cssUrl = new URL(asset, self.location.origin);
    const css = await (await cache.match(asset)).text();
    for (const [, ref] of css.matchAll(CSS_URL)) {
      if (ref.startsWith("data:")) continue;
      const { origin, pathname } = new URL(ref, cssUrl);
      if (origin === self.location.origin && pathname.startsWith(STATIC_PREFIX)) {
        if (!assets.has(pathname)) fonts.add(pathname);
      }
    }
  }
  await cache.addAll([...fonts]);
  await cache.put(OFFLINE_URL, page);
}

async function offlinePage() {
  const cached = await caches.match(OFFLINE_URL, { cacheName: CACHE });
  return (
    cached ??
    new Response("Brak połączenia z Sano. Sprawdź internet i spróbuj ponownie.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  );
}
