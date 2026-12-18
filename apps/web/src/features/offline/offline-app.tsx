"use client";

import type { MealState, OfflineSnapshotDto } from "@sano/core";
import { todayOnDevice, withOfflineChanges } from "@sano/core/offline";
import { MAIN_CONTENT_ID } from "@sano/ui";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppNavigationProvider } from "@/features/navigation/app-link";
import { TabBar } from "@/features/navigation/tab-bar";
import { OfflineBanner } from "./offline-banner";
import { OfflineDay } from "./offline-day";
import { useOfflineLocation } from "./offline-location";
import { OfflineNotice } from "./offline-notice";
import { offlineProfileId } from "./offline-profile";
import { OfflineRecipeScreen } from "./offline-recipe-screen";
import { OfflineShopping } from "./offline-shopping";
import { queueMealState, queueShoppingCheck } from "./outbox";
import { readOutbox, readSnapshot, type OutboxEntry } from "./store";
import { syncOutbox } from "./sync";

type Loaded =
  | { status: "loading" }
  | { status: "none" }
  | { status: "ready"; snapshot: OfflineSnapshotDto; outbox: OutboxEntry[]; today: string };

/**
 * Widok offline (ADR 011) na stronie `/offline`, którą service worker podaje bez sieci pod
 * adresem, o który prosił użytkownik. Z migawki w IndexedDB rysuje ten ekran, który pasuje do
 * adresu: plan dnia (`/`), przepis (`/przepisy/<id>`) albo listę zakupów (`/zakupy`). Inne adresy
 * i brak danych: „Brak połączenia”. Nawigacja między ekranami bez sieci (`AppLink` → `history`).
 *
 * Zmiany offline (stan posiłku, odhaczenie) idą do kolejki, a ekran pokazuje migawkę z nałożoną
 * kolejką. Kolejka wysyła się przy starcie, powrocie karty i zdarzeniu `online`; po udanej wysyłce
 * strona wczytuje się od nowa, czyli już z serwera (komunikaty o konfliktach pokaże zwykła strona).
 */
export function OfflineApp() {
  const { href, navigate } = useOfflineLocation();
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  // Dzień planu wybrany offline; zostaje przy przejściu do przepisu i z powrotem.
  const [selected, setSelected] = useState<string | null>(null);
  // Wysyłka kolejki w toku: przyciski zmian czekają (zmiana w trakcie dałaby fałszywy konflikt).
  const [syncing, setSyncing] = useState(false);

  const reloadOutbox = async (profileId: string) => {
    const outbox = await readOutbox(profileId);
    setLoaded((current) => (current.status === "ready" ? { ...current, outbox } : current));
  };

  /**
   * Wysyłka kolejki, a po niej zwykła strona, jeśli serwer odpowiada. `reloadAlways`: po `online`
   * wracamy na zwykłą stronę także bez zmian, ale dopiero gdy serwer odpowie (sieć bywa już, a VPN
   * jeszcze nie: przeładowanie dałoby wtedy pusty ekran do limitu SW i znowu widok offline).
   */
  const trySync = useEffectEvent(async (profileId: string, reloadAlways: boolean) => {
    setSyncing(true);
    try {
      const outcome = await syncOutbox(profileId);
      const reachable =
        outcome.status === "done" &&
        (outcome.sent > 0 || (reloadAlways && (await serverResponds())));
      if (reachable) {
        window.location.reload();
        return;
      }
      await reloadOutbox(profileId);
    } catch (error) {
      console.warn("Nie udało się wysłać zmian offline", error);
    } finally {
      setSyncing(false);
    }
  });

  useEffect(() => {
    let active = true;
    const profileId = offlineProfileId();
    const load = profileId
      ? Promise.all([readSnapshot(profileId), readOutbox(profileId)])
      : Promise.resolve([undefined, []] as const);
    load
      .catch((error: unknown) => {
        console.warn("Nie udało się odczytać danych trybu offline", error);
        return [undefined, []] as const;
      })
      .then(([snapshot, outbox]) => {
        if (!active) return;
        setLoaded(
          snapshot
            ? { status: "ready", snapshot, outbox: [...outbox], today: todayOnDevice() }
            : { status: "none" },
        );
        if (snapshot && outbox.length > 0) void trySync(snapshot.profileId, false);
      });
    return () => {
      active = false;
    };
  }, []);

  const profileId = loaded.status === "ready" ? loaded.snapshot.profileId : null;
  const hasPending = loaded.status === "ready" && loaded.outbox.length > 0;
  const syncIfPending = useEffectEvent(() => {
    if (profileId && hasPending) void trySync(profileId, false);
  });
  useEffect(() => {
    if (!profileId) return;
    const onOnline = () => void trySync(profileId, true);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      // PWA otwarta przez noc: „dziś” i „można oznaczyć jako zjedzony” od nowa.
      const today = todayOnDevice();
      setLoaded((current) =>
        current.status === "ready" && current.today !== today ? { ...current, today } : current,
      );
      syncIfPending();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [profileId]);

  // Po przejściu na inny ekran: tytuł karty z nagłówka i fokus na nagłówku. Router Next nie
  // ogłasza zmiany adresu z `pushState`, a fokus zostałby na linku, którego już nie ma.
  const shownHref = useRef<string | null>(null);
  const ready = loaded.status === "ready";
  useEffect(() => {
    if (!ready || href === null) return;
    const heading = document.querySelector<HTMLElement>("h1");
    if (heading?.textContent) document.title = `${heading.textContent} · Sano`;
    if (shownHref.current !== null && shownHref.current !== href && heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
    shownHref.current = href;
    // `selected`: inny dzień planu to inny nagłówek („Dziś”, „Środa, 16 grudnia”) przy tym samym adresie.
  }, [ready, href, selected]);

  if (loaded.status === "loading" || href === null) return <Loading />;
  if (loaded.status === "none") return <OfflineNotice />;

  const { snapshot, outbox, today } = loaded;
  const view = withOfflineChanges(snapshot, outbox);
  const save = (change: Promise<void>) => {
    change
      .then(() => reloadOutbox(snapshot.profileId))
      .catch((error: unknown) => console.warn("Nie udało się zapisać zmiany offline", error));
  };
  const changeMealState = (date: string, position: number, state: MealState) =>
    syncing ? undefined : save(queueMealState(snapshot, date, position, state, today));
  const changeChecked = (listId: string, productId: string, checked: boolean) =>
    syncing ? undefined : save(queueShoppingCheck(snapshot, listId, productId, checked));

  const url = new URL(href, window.location.origin);
  const recipeId = /^\/przepisy\/([^/]+)$/.exec(url.pathname)?.[1];
  let screen;
  if (url.pathname === "/") {
    screen = (
      <OfflineDay
        snapshot={view}
        today={today}
        selected={selected ?? today}
        onSelect={setSelected}
        onMealState={changeMealState}
        busy={syncing}
      />
    );
  } else if (recipeId) {
    screen = (
      <OfflineRecipeScreen
        snapshot={view}
        recipeId={safeDecode(recipeId)}
        servingsParam={url.searchParams.get("porcje")}
      />
    );
  } else if (url.pathname === "/zakupy") {
    screen = <OfflineShopping snapshot={view} onChecked={changeChecked} busy={syncing} />;
  } else {
    screen = <OfflineNotice hasOfflineData />;
  }
  return (
    <AppNavigationProvider navigate={navigate}>
      <OfflineBanner fetchedAt={snapshot.fetchedAt} pendingChanges={outbox.length} />
      {screen}
      <TabBar pathname={url.pathname} />
    </AppNavigationProvider>
  );
}

/** Czy serwer odpowiada (lekki plik spoza SW, krótki limit czasu). */
async function serverResponds(): Promise<boolean> {
  try {
    const response = await fetch("/manifest.webmanifest", {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Id przepisu z adresu; zepsute kodowanie (`%E0%A4`) to po prostu nieznany przepis. */
function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return "";
  }
}

function Loading() {
  return (
    <main
      id={MAIN_CONTENT_ID}
      className="mx-auto w-full max-w-md flex-1 px-4 py-6"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Wczytywanie…</span>
    </main>
  );
}
