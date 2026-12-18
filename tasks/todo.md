# W toku: tryb offline tygodnia z synchronizacją (web PWA) (plan zaakceptowany 2026-12-17, wszystkie pytania według rekomendacji)

Źródło: „Kolejne zadania” → „Tryb offline dla zapisanego tygodnia + synchronizacja z bazą” (2026-11-27), ADR 009 (SW bez danych, „plan offline to osobne zadanie”), ADR 010 (lista zakupów).

## Cel

1. Bez sieci (tryb samolotowy, wyłączony serwer, brak VPN) aplikacja pokazuje dane ostatnio pobrane online dla wybranego profilu: pasek tygodnia i plan dnia, przepisy z planu i listy zakupów (własną i udostępnione).
2. Offline można: oznaczyć posiłek Zjedzony / Pominięty / cofnąć oraz odhaczyć produkt na liście zakupów. Zmianę widać od razu na urządzeniu.
3. Po powrocie sieci zmiany z kolejki idą na serwer przez istniejące use case'y, a użytkownik dostaje informację o zmianach, których nie dało się zapisać (konflikt).
4. Widać, że dane są offline i z kiedy są („Bez połączenia · dane z 17.12, 14:05”).
5. Decyzje w nowym ADR 011.

## Stan dziś (sprawdzone 2026-12-17)

- SW (`apps/web/public/sw.js`, ADR 009): nawigacje zawsze z sieci, bez sieci (błąd, 10 s bez nagłówków, 502/503/504) odpowiada zapisaną stroną `/offline` **pod tym samym adresem**. Cache tylko `/offline`, `/_next/static` z jej HTML, fonty, ikony. Nowy build = nowy SW i cache (`?v=<wersja>-<build>`).
- `/offline` (`app/offline/page.tsx`) jest w pełni statyczna (○), poza grupą `(app)`, bez bazy i ciasteczek.
- Dane: Server Components czytają przez `getWebCore()` (`day.get|week`, `recipes.details`, `shopping.get`), mutacje przez Server Actions (`features/*/actions.ts`). DTO są zwykłym JSON (`DayPlanDto`, `WeekDto`, `RecipeDetailsDto`, `ShoppingListDto`).
- Komponenty widoków dostają DTO, ale część jest serwerowa i woła akcje albo `loadRecipe` (np. `recipe-details.tsx` ładuje dane sam, `shopping-list-view.tsx` importuje akcje, `meal-card.tsx` używa `Link` i `MealStateButtons`). `@sano/core/format` jest bezpieczny dla klienta.
- Zmiany są bezwzględne i mają już ochronę: stan posiłku wysyła `state` + `from` (konflikt, gdy w bazie jest inny stan), niezapisany dzień wymaga `profileVersion`; odhaczenie listy `checked: true|false` (konflikt wersji ponawiany raz). „Zjedzony tylko dziś i wstecz” sprawdza domena zegarem serwera w chwili zapisu.
- Porcje na ekranie przepisu: `?porcje=N` liczone na serwerze (`recipes.details`). `@sano/core/preview` pokazuje, że domena działa w kliencie (admin).

## Propozycje

- **P1. Dane offline jako migawka JSON w IndexedDB, nie cache HTML.** Route Handler `GET /offline/dane` (profil z ciasteczka, bez profilu 401) zwraca jeden obiekt: `profileId`, `today`, `weeks` i `days` (plan każdego dnia z `profileName`, P3), `recipes` (szczegóły każdego przepisu z tych dni i z list zakupów, porcje bazowe), `shoppingLists` (jak `shopping.get`), `fetchedAt`, `schemaVersion`. Liczy go nowy use case w fasadzie web (`offline.snapshot`), składający istniejące use case'y. Klient zapisuje go w IndexedDB (mały własny wrapper ~60 linii, bez biblioteki, jak ręczny SW). Cache HTML odrzucony już w ADR 009 (stare RSC, nie da się w nim pokazać zmian z kolejki).
- **P2. Widok offline w tej samej stronie `/offline`.** SW już podaje ją pod adresem, o który prosił użytkownik, więc strona (klient) czyta `location.pathname` i rysuje z migawki: `/` (tydzień + dzień), `/przepisy/<id>`, `/zakupy`; inne adresy i brak migawki → dzisiejsze „Brak połączenia”. Nawigacja offline między tymi widokami bez sieci: `history.pushState` + stan w kliencie (nie `next/link`, bo router pobierałby RSC). Strona zostaje statyczna (○), więc jest w precache.
- **P3. Zakres dni:** od poniedziałku bieżącego tygodnia do niedzieli następnego (14 dni); z list zakupów tylko przepisy (po review B2, 2026-12-18). Dni bez zapisanego planu: podgląd z szablonu, jak online.
- **P4. Wspólne komponenty widoku.** Widoki dnia, przepisu i listy rozdzielone na część prezentacyjną (DTO + callbacki/sloty, bez akcji i `loadRecipe`) i opakowania online (Server Components + akcje) / offline (klient + kolejka). Bez kopiowania JSX: offline ma wyglądać tak samo. Linki przez mały komponent `AppLink` (online `next/link`, offline `pushState`).
- **P5. Co działa offline:** stan posiłku (Zjedzony / Pominięty / cofnij) i odhaczenia na listach. Wybór przepisu, porcje listy, dni, udostępnianie, profil: przyciski nieaktywne z podpowiedzią „Dostępne po połączeniu” (wymagają puli przepisów albo przeliczenia listy z planu).
- **P6. Porcje przepisu offline:** licznik porcji przelicza w kliencie przez nowe wejście `@sano/core/offline` (bez `server-only`, jak `preview`): domena `scaleRecipe` na danych z migawki (przepis + produkty z miarami). Zmiana decyzji „porcje liczone na serwerze” tylko dla trybu offline; online bez zmian. Alternatywa: offline tylko porcje bazowe, licznik nieaktywny (pytanie 2).
- **P7. Kolejka zmian (outbox) w IndexedDB.** Każda zmiana offline to wpis bezwzględny: `{ id, kind: "mealState", date, position, state, from, profileVersion }` albo `{ kind: "shoppingCheck", listId, productId, checked }`, z `createdAt`. Kolejne zmiany tego samego posiłku/produktu zastępują poprzedni wpis (ostatnia wygrywa, `from` zostaje z pierwszego). Migawka w IndexedDB jest od razu poprawiana lokalnie (widok pokazuje stan po zmianie).
- **P8. Synchronizacja z poziomu strony, nie SW.** Background Sync API nie działa w Safari/iOS. Kolejka wysyłana przy: starcie strony online, zdarzeniu `online`, powrocie karty (`visibilitychange`), przycisku „Spróbuj ponownie”. Route Handler `POST /offline/zmiany` (profil z ciasteczka; pierwotnie planowana Server Action `syncOfflineChangesAction`, zmienione w kroku 6, ADR 011 pkt 9) woła po kolei istniejące use case'y (`day.changeState`, `shopping.setChecked`) i zwraca wynik dla każdego wpisu: `applied` / `conflict` / `rejected` (np. lista już nie istnieje, posiłek przyszłego dnia). Kolejka usuwa wpisy `applied` i `conflict/rejected` (z komunikatem), błędy sieci zostawia. Po synchronizacji pobranie świeżej migawki i `router.refresh()`.
- **P9. Konflikty:** stan posiłku z `from` z chwili zmiany offline: inny stan w bazie (druga osoba/urządzenie) → zmiana odrzucona, komunikat „Nie zapisano: Obiad pt. 18 gru (zjedzony). W międzyczasie zmieniono to na innym urządzeniu.”. Odhaczenie: bez konfliktu (bezwzględne, jak ADR 010, ostatni zapis wygrywa). Dzień zapisany w międzyczasie z innego szablonu: istniejąca reguła `profileVersion` → konflikt.
- **P10. Kiedy pobieramy migawkę:** w tle po każdym wejściu online na stronę z grupy `(app)` z profilem (komponent kliencki w layoucie), najwyżej raz na 5 min i po każdej własnej zmianie planu/listy (oraz po `LiveRefresh`). Tylko dla bieżącego profilu; zmiana profilu podmienia migawkę, a „Zmień profil” czyści ją i kolejkę po synchronizacji. Rozmiar: rzędu kilkudziesięciu–kilkuset KB.
- **P11. Wersje:** `schemaVersion` migawki i kolejki. Nowy build ze zgodną wersją używa danych; niezgodna migawka → pobranie od nowa, niezgodna kolejka → próba wysłania znanego formatu, inaczej odrzucenie z komunikatem.
- **P12. Zdjęcia potraw offline:** pomijamy (miejsce na zdjęcie z ikoną jak przy przepisie bez zdjęcia). Opcja na później: SW zapisuje wersję 480w przepisów z migawki.
- **P13. Gdy sieć zniknie na otwartej stronie online:** akcja Server Action kończy się błędem sieci → komunikat „Brak połączenia. Przejdź do trybu offline” z przyciskiem (pełne przeładowanie, SW poda widok offline). Bez automatycznego przenoszenia zmian z online do kolejki (pytanie 5).

## Plan

- [x] 1. **ADR 011** (do akceptacji przed kodem): P1–P13 po odpowiedziach na pytania, poprawka ADR 009 (SW dalej bez danych; dane w IndexedDB), ADR 010 (lista offline tylko odhaczenia), wpis w `docs/architecture.md`.
      Zaakceptowane (2026-12-17, status „przyjęta”): `docs/decisions/011-offline-week.md` (status: proponowana, 13 punktów decyzji, konsekwencje m.in. ITP Safari ~7 dni, rozmiar precache `/offline`, domena w bundlu klienta; alternatywy: cache HTML, local-first, Background Sync, Serwist, `idb`/Dexie, wybór przepisu offline, LWW, kolejka z online, zdjęcia, porcje bazowe). Odwołania: ADR 009 i ADR 010 (Konsekwencje), `docs/architecture.md` → Przepływ danych (zamiast TODO o planie offline).
- [x] 2. **Core: migawka i synchronizacja.** Use case `offline.snapshot` (fasada web, składa `day.week`/`day.get`/`recipes.details`/`shopping.get`, bez nowych zapytań do bazy poza tym, co robią), typ `OfflineSnapshotDto` i `OfflineChange`, use case `offline.sync` (zod dla wpisów, wywołuje istniejące use case'y, mapuje `ConflictError`/`NotFoundError`/`DomainError` na wynik wpisu). Jeśli P6: wejście `@sano/core/offline` (`scaleRecipeForOffline`). Weryfikacja: skrypt tsx w scratchpadzie: migawka dla profilu z seeda (dni, przepisy, listy, rozmiar JSON), sync: zastosowany stan, konflikt `from`, przyszły dzień odrzucony, odhaczenie na liście udostępnionej, lista nieistniejąca; lint, typecheck, Sheriff.
      Zrobione (2026-12-17): `application/recipes/recipe-details-dto.ts` (`toRecipeDetailsDto`, wspólne dla `GetRecipeDetails` i offline), `application/recipes/offline-recipe.ts` (`OfflineRecipeDto`: dane przepisu i jego produktów jako JSON, `toOfflineRecipeDto`, `offlineRecipeDetails(dto, porcje?)` → `Recipe.restore`/`Product.restore` + domena; porcje spoza 1–`MAX_SERVINGS` albo ułamek → bazowe), `application/meal-planning/offline-dto.ts` (czysty: `OFFLINE_SCHEMA_VERSION = 1`, `OFFLINE_SYNC_MAX_CHANGES = 200`, `OfflineSnapshotDto`, `OfflineChange` = `mealState` | `shoppingCheck`, `OfflineChangeResultDto` `applied|conflict|rejected`), `application/meal-planning/offline.ts` (`GetOfflineSnapshot`: 2 tygodnie od bieżącego przez `day.week`, 14 × `day.get` po kolei, `shopping.get`, przepisy z dni i list bez szkiców; `SyncOfflineChanges`: każdy wpis osobno przez zod, potem `day.changeState` / `shopping.setChecked`, `ConflictError` → `conflict`, `NotFoundError`/`DomainError`/`ValidationError`/`ZodError` → `rejected` z komunikatem, inne błędy przerywają), `createOffline` w `meal-planning-module.ts`, fasada web `offline.snapshot|sync`, `Clock.now()`. Wejście `@sano/core/offline` (bez `server-only`: `offlineRecipeDetails`, `MAX_SERVINGS`, stałe i typy z `offline-dto.ts`; plik use case'ów nie może trafić do klienta, bo `day-plan.ts` importuje `node:crypto`), `package.json` exports, Sheriff entry `core-offline`, ESLint (bez `server-only`/`node:` jak `preview`), typy w `@sano/core`. Weryfikacja: `scratchpad/offline/core-check.mts` (tsx z `packages/core`, baza dev) 17/17: migawka profilu „Domowy” 150–220 ms, 33 KB (3 przepisy; przy pełnym tygodniu szacunkowo ~200 KB), dni 14.12–27.12, wszystkie przepisy z planu i listy; JSON bez utraty (różnią się tylko klucze `undefined`); `offlineRecipeDetails` = `recipes.details` dla wszystkich przepisów i porcji bazowe/1/4/7 (12/12); sync: Zjedzony → `applied`, ponowienie → `applied`, `from` niezgodne → `conflict` (stan bez zmian), przyszły dzień → `rejected`, złe wpisy osobno → `rejected` z `id`, cofnięcie → `applied`, odhaczenie własnej listy i odznaczenie przez profil z udostępnieniem → `applied`, nieistniejąca lista → `rejected`; dane dev przywrócone (stan posiłku, odhaczenie). Nie sprawdzone: profil bez dostępu do listy (w bazie są tylko 2 profile; reguła to istniejący `accessFor`). Uwaga do kroku 6: komunikat konfliktu z use case'u brzmi „…w innej karcie. Odśwież stronę.”, więc widok offline składa własny tekst ze statusu i danych posiłku. Lint (Sheriff), typecheck, format.
- [x] 3. **Web: endpoint, magazyn, pobieranie migawki.** `app/offline/dane/route.ts` (`connection()`, profil z ciasteczka, 401 bez profilu, `Cache-Control: no-store`), `features/offline/store.ts` (IndexedDB: `snapshot`, `outbox`), `SnapshotSync` w layoucie `(app)` (P10). Weryfikacja: `next build` + `next start`, Playwright: po wejściu na `/` migawka w IndexedDB, zmiana stanu posiłku online → nowa migawka; `curl` 401 bez profilu.
      Zrobione (2026-12-17): `app/offline/dane/route.ts` → `features/offline/snapshot-response.ts` (profil z ciasteczka, `offline.snapshot`, `Cache-Control: no-store`; brak/nieistniejący/zły profil → 401). `features/offline/store.ts` (IndexedDB `sano-offline` v1: magazyny `snapshots` po `profileId` i `outbox` po `id` z indeksem `profileId`; `readSnapshot` pomija inny `schemaVersion`, `writeSnapshot`). `features/offline/snapshot-refresher.tsx` (klient: przy montażu i `visibilitychange` pobiera, gdy zapisana migawka starsza niż 5 min; prop `renderedAt` z serwera zmienia się tylko po `refresh()`/`redirect()` akcji albo `router.refresh()`, wtedy pobiera od razu z opóźnieniem 1 s; jedno pobranie naraz, bez sieci nic; migawka innego profilu/formatu nie jest zapisywana; `navigator.storage.persist()`; błędy tylko `console.warn`). `features/offline/offline-data-sync.tsx` (serwer: `connection()` przed `try`, profil z ciasteczka, `renderStamp()`; ESLint `react-hooks/purity` nie pozwala na `Date.now()` w ciele komponentu) w `<Suspense>` w layoucie `(app)`. Server Action synchronizacji przeniesiona do kroku 6 (tam jest pierwsze użycie i test). Weryfikacja: `next build` (`/offline` nadal ○, `/offline/dane` ƒ), `next start` 7420: `curl` bez profilu / zły UUID / śmieci → 401 `no-store`; Playwright `scratchpad/offline/snapshot.mjs` (390 px) 8/8: bez profilu brak pobrań, po wyborze profilu migawka w IndexedDB (14 dni, 3 przepisy), nawigacja kliencka i przeładowanie < 5 min bez pobrania, odhaczenie i odznaczenie na `/zakupy` → od razu nowa migawka z tym stanem, powrót karty przy migawce starszej niż 5 min → pobranie, konsola bez błędów. Lint, typecheck, format. Uwaga (istniało przed zmianą, z commitu 3f17f59): `next build` loguje 12 × „Nie udało się odczytać profilu dla menu”, bo `MainNavigation` łapie w `catch` przerwanie `connection()` przy prerenderze; do zgłoszenia użytkownikowi.
- [x] 4. **Web: wspólne komponenty widoków (P4).** Rozdzielenie dnia, przepisu i listy na prezentację + opakowanie online; `AppLink`. Online bez zmian w wyglądzie i działaniu. Weryfikacja: Playwright przed/po (zrzuty `/`, przepis, `/zakupy` 390 px, porównanie), akcje online działają, lint, typecheck.
      Zrobione (2026-12-17): `features/navigation/app-link.tsx` (klient: bez `AppNavigationProvider` zwykły `next/link`, z nim `<a>` + `navigate(href, {replace, scroll})`; klik z modyfikatorem zostaje linkiem). Dzień: `MealCard({meal, actions})` (slot akcji, linki przez `AppLink`), `DayPlanView({day, mealActions(meal, {canMarkEaten, eatenHintId})})`, `meal-state-toggles.tsx` (przyciski `submit name=state`, `pending`, `error`; formularz robi opakowanie), `MealStateButtons` = formularz z akcją + `MealStateToggles`, `online-day-plan.tsx` (`OnlineDayPlan`: `MealStateButtons` + link Zmień/Wybierz przepis do `/posilek/N`), `WeekBar({week, selectDay})` i `DatePicker({action})` (typ `SelectDay = (formData) => void | Promise<void>`: online `selectDayAction`, offline funkcja klienta). Przepis: `recipe-view.tsx` (`RecipeView({recipe})`, nagłówek z `BackLink` przez `AppLink`), `RecipeDetails` tylko ładuje i renderuje `RecipeView`, `ServingsStepper` przez `AppLink`. Lista: `shopping-items.tsx` (`ItemCheckButton` submit albo `onClick`, `ServingsFields` z `disabled`), `ShoppingListView({list, item, recipe, clearChecked, ownerTools})` + eksport `Disclosure`, `online-shopping-list.tsx` (`OnlineShoppingList` z formularzami i narzędziami właściciela), `ItemToggle`/`ServingsControl` używają części wspólnych. Stałe `MIN_PLAN_DATE`, `MAX_PLAN_DATE`, `SHOPPING_LIST_MAX_SERVINGS` dodane do `@sano/core/offline` (wspólne widoki biorą stałe stamtąd; do opisania w `apps/web/CLAUDE.md` w kroku 9, bo reguła „stałe tylko jako propsy” jest już nieaktualna). Przy okazji (prośba użytkownika): `MainNavigation` woła `connection()` przed `try`, `next build` bez 12 ostrzeżeń „Nie udało się odczytać profilu dla menu” (zostało tylko wcześniejsze ostrzeżenie o foncie Atkinson). Weryfikacja: `next build` (`/offline` ○), `next start` 7420, `scratchpad/views/capture.mjs` (6 ekranów 390 px: dziś, następny tydzień, dzień z przepisami, przepis 1 i 2 porcje, zakupy; zrzut całej strony + HTML nagłówka i `main`): dwa przebiegi przed zmianą identyczne, po zmianie identyczne z przed (PNG i HTML bajt w bajt). `scratchpad/views/actions.mjs` 17/17: pasek tygodnia, kalendarz 25.12, Dziś, Pomiń/Zjedzony i cofnięcie, Zmień → `/posilek/1`, porcje przepisu +/−, powrót do planu, odhaczenie po przeładowaniu i odznaczenie, porcje listy + i Przywróć, narzędzia właściciela, konsola bez błędów; dane po testach jak przed (HTML 6 ekranów = przed). Test migawki z kroku 3 nadal 8/8. `pnpm lint`, `typecheck`, `format:check`.
- [x] 5. **Web: widok offline (P2, P5, P6, P12).** `/offline` jako klient czytający migawkę: tydzień i dzień (wybór dnia w obrębie migawki), przepis z porcjami, listy zakupów; pasek „Bez połączenia · dane z …”; brak migawki → dotychczasowa strona. Strona dalej ○ (sprawdzić w buildzie). Weryfikacja: Playwright `setOffline(true)` po wizycie online: `/`, inny dzień, przepis (porcje 1→4 zgodne z online), `/zakupy`, nieznany adres → „Brak połączenia”; twarde przeładowanie offline; konsola bez błędów.
      Zrobione (2026-12-18): Core (`@sano/core/offline`): `application/meal-planning/offline-view.ts` (`todayOnDevice()` z zegara i strefy urządzenia, `offlineDay(snapshot, date, today)` z przeliczonym `today` i `canMarkEaten` przez `canMarkEatenOn` i bez zdjęć, `offlineWeek(snapshot, selected, today)`: dni spoza migawki z samymi datami), `isPlanDate`; `offlineRecipeDetails` bez `imageUrl` (P12, dane w migawce zostają); `formatDateTimeShort(iso)` w `@sano/core/format` („17.12, 14:05”, strefa urządzenia). Web: `app/offline/page.tsx` = `<OfflineApp />` (nadal ○). `features/offline/`: `offline-app.tsx` (profil z `localStorage`, migawka z IndexedDB, ekran wg adresu: `/` → `OfflineDay`, `/przepisy/<id>` → `OfflineRecipeScreen`, `/zakupy` → `OfflineShopping`, inne → `OfflineNotice` z linkiem do planu; `AppNavigationProvider` + `TabBar pathname`; wybrany dzień w stanie strony, przeżywa przejście do przepisu i z powrotem), `offline-location.ts` (`useSyncExternalStore` na `location` + `popstate` + własne zdarzenie; `navigate` przez `history.pushState/replaceState`: Next 16 łata te metody, zapisuje stan routera i przy „Wstecz” odtwarza drzewo `/offline` bez pobierania; przy starcie router bierze adres z `window.location`, więc adres zostaje), `offline-profile.ts` (`sano-offline-profile` w `localStorage`: ciasteczko profilu jest `httpOnly`; zapis w `SnapshotRefresher`, usunięcie przez `ForgetOfflineProfile` w `OfflineDataSync` na stronie bez profilu), `offline-banner.tsx` („Bez połączenia · dane z …”, podpowiedź `offline-hint`, „Spróbuj ponownie” = przeładowanie), `offline-notice.tsx` (dotychczasowe „Brak połączenia” albo „Ten ekran wymaga połączenia” z linkiem „Plan dnia”), `offline-day.tsx` (przyciski stanu nieaktywne do kroku 6, „Zmień/Wybierz przepis” `aria-disabled` z podpowiedzią, dzień spoza migawki → komunikat z zakresem dni), `offline-recipe-screen.tsx`, `offline-shopping.tsx` (odhaczenie i porcje nieaktywne, narzędzia właściciela → tekst „po połączeniu”). Wspólne: `features/recipes/servings-param.ts` (`parseServings` dla online i offline), `TabBar({pathname?})` przez `AppLink` z odstępem pod paskiem (wcześniej w `MainNavigation`), `ItemCheckButton disabled`. Weryfikacja: `next build` (`/offline` ○, bez ostrzeżeń poza fontem), `next start` 7420, `scratchpad/offview/offline.mjs` 31/31 (online: migawka, wskaźnik profilu, SW; offline: pasek z czasem danych, „Dziś”, 7 dni, menu, wybór dnia, przyciski nieaktywne, przepis bez przeładowania dokumentu, +3 → `?porcje=4` i składniki/kroki/makro = online na 4 porcje, bez zdjęcia, powrót z zachowanym dniem, „Wstecz”, `/zakupy` nieaktywne odhaczanie, zakładka bieżąca, `/profil` → wymaga połączenia, twarde wejście na przepis `?porcje=4` i `?porcje=abc`, przepis spoza migawki, nieznany adres, dzień 2027-03-01 → komunikat; po „Zmień profil” wskaźnik usunięty i offline dotychczasowe „Brak połączenia”; konsola bez błędów), zrzuty w `scratchpad/offview/shots/`. Online bez zmian: `views/capture.mjs` na Dockerze 7410 (commit 8c04109, ta sama baza) i na 7420: zrzuty identyczne, HTML różni się tylko id Server Actions (inny build); `views/actions.mjs` 17/17, dane po testach jak przed; `offline/snapshot.mjs` 8/8. `pnpm lint`, `typecheck`, `format:check`. Do kroku 6/9: tytuł karty offline zostaje „Brak połączenia · Sano”; migawka profilu zostaje w IndexedDB po „Zmień profil” (czyści ją krok 6, P10).
- [x] 6. **Web: zmiany offline i synchronizacja (P7–P9, P13).** Synchronizacja (planowana Server Action `syncOfflineChangesAction`, zrobiona jako Route Handler `POST /offline/zmiany`; profil z ciasteczka → `offline.sync`), kolejka, lokalna poprawka migawki, wysyłka przy `online`/`visibilitychange`/starcie, komunikaty o konfliktach, błąd sieci na stronie online. Weryfikacja Playwright: offline Zjedzony + odhaczenie → przeładowanie offline nadal pokazuje → online → dane w bazie (skrypt), kolejka pusta; konflikt: offline zmiana, w drugiej karcie online inna zmiana tego posiłku → po sync komunikat i stan z bazy; lista udostępniona odhaczona offline przez drugi profil → właściciel widzi na żywo po sync (SSE).
      Zrobione (2026-12-18): **Zmiana względem planu (do ADR 011 w kroku 9):** wysyłka przez Route Handler `POST /offline/zmiany` (`features/offline/changes-response.ts`), nie Server Action: kolejkę wysyła też widok offline, czyli strona `/offline` podana pod dowolnym adresem, a Server Action trafia do strony pod bieżącym adresem. Ciało `{profileId, changes}`, tylko `application/json` (415), profil z ciasteczka (brak/zły → 401), `profileId` z ciała tylko potwierdza (inny → 409, kolejka czeka na ten profil), `changes` nie tablica / za dużo → 400, wynik każdej zmiany z `offline.sync`. Domena: `totalsByState(meals)` wydzielone z `summarizeDay` (zaplanowane = niepominięte, spożyte = zjedzone). Core (`@sano/core/offline`): `withOfflineChanges(snapshot, changes)` (stan posiłków i odhaczenia z kolejki, sumy dnia przez `totalsByState` + `compareWithKcalGoal`, dzień zapisany, `plannedKcal` w pasku), `canMarkEatenOn`. Web `features/offline/`: `store.ts` (`OutboxEntry` = `OfflineChange` + `profileId`, `key`, `label`, `createdAt`, `schemaVersion`; `readOutbox`, `replaceChange(profileId, key, entry|null)` w jednej transakcji, `deleteChanges(ids)`, `deleteSnapshot`, `markSnapshotStale` + `StoredSnapshot.stale`), `outbox.ts` (`queueMealState`, `queueShoppingCheck`: `from` i `profileVersion` z migawki, czyli z ostatniego stanu serwera, powrót do stanu z migawki usuwa wpis; Zjedzony przyszłego dnia blokowany `canMarkEatenOn`; id bez `crypto.randomUUID`), `sync.ts` (`syncOutbox`: Web Locks na całe urządzenie, wpisy innego `schemaVersion` usuwane z komunikatem (P11), partie po `OFFLINE_SYNC_MAX_CHANGES`, błąd sieci/5xx → `offline`, 401/409 → `skipped`, rozstrzygnięte wpisy usuwane po id, konflikty/odrzucone → komunikat, po zapisie migawka `stale`), `sync-problems.ts` (komunikaty w `localStorage`, `useSyncExternalStore`), `offline-status.tsx` (`SyncProblems` nad menu z „Rozumiem”, `ConnectionLost`: zdarzenie `offline` → pasek „Przejdź do trybu offline”). `OfflineApp`: migawka + kolejka, widok z `withOfflineChanges`, wysyłka przy starcie (gdy kolejka niepusta), `visibilitychange`, `online` (po udanej wysyłce, a po `online` zawsze, przeładowanie na zwykłą stronę). `OfflineDay`: ten sam formularz `MealStateToggles`, `onSubmit` czyta `submitter.value` → kolejka. `OfflineShopping`: `ItemCheckButton onClick`. `OfflineBanner`: „Do wysłania: N zmian” (`role="status"` zawsze w DOM), nowa podpowiedź. `SnapshotRefresher`: najpierw `syncOutbox`, po zapisie `router.refresh()` (nowy `renderedAt` pobiera migawkę), nasłuch `online`, migawka `stale` pobierana mimo wieku < 5 min. `ForgetOfflineProfile` usuwa migawkę poprzedniego profilu (kolejka zostaje do jego ponownego wyboru). `app/(app)/error.tsx` (P13: błąd sieci albo odpowiedź pośrednika w akcji → „Brak połączenia” + „Przejdź do trybu offline”, inny błąd → „Coś poszło nie tak”; „Spróbuj ponownie” = `retry`). Błąd znaleziony testem i poprawiony: po wysyłce z widoku offline i przeładowaniu odświeżacz uznawał młodą migawkę za aktualną, więc następna zmiana offline miała złe `from` (stąd `markSnapshotStale`). Weryfikacja: `next build` (`/offline` ○, `/offline/zmiany` ƒ), `curl`: bez profilu / zły UUID → 401, nie JSON → 415. `scratchpad/offview/sync.mjs` 27/27: endpoint 409/400/zły wpis `rejected`; offline Zjedzony od razu (plakietka, podsumowanie przeliczone), „Do wysłania: 1 zmiana”, Pomiń→Zjedzony = jeden wpis z `from` sprzed pierwszej, powrót do stanu z serwera usuwa wpis, odhaczenie offline, „2 zmiany”, przeładowanie offline zachowuje zmianę; powrót sieci → wysyłka, zwykła strona, kolejka pusta, Zjedzony i odhaczenie w bazie, podsumowanie dnia online = offline, bez komunikatu; migawka odświeżona po wysyłce; konflikt (offline Pomiń, druga przeglądarka cofa Zjedzony) → komunikat „Nie zapisano: Śniadanie pon. 14 gru (pominięty). W międzyczasie zmieniono to na innym urządzeniu.” i stan z serwera, „Rozumiem” zamyka; „Drugi domownik” odhacza offline na liście udostępnionej → właściciel widzi na żywo (SSE) po wysyłce; P13: `offline` na `/zakupy` → pasek → widok offline; przerwany POST akcji → ekran „Brak połączenia” z „Przejdź do trybu offline”; „Zmień profil” usuwa migawkę; konsola bez błędów (poza sieciowymi). `offline.mjs` 32/32 (przyciski offline aktywne, Zmień z podpowiedzią), `views/actions.mjs` 17/17, `offline/snapshot.mjs` 8/8; `offview/reset.mjs` + `views/capture.mjs`: dane po testach jak przed (HTML 6 ekranów, poza id akcji). Nie sprawdzone w teście: Zjedzony offline w przyszłym dniu z przepisem (w danych dev brak takiego dnia; ta sama blokada `aria-disabled` co online + `canMarkEatenOn` w `queueMealState` + reguła domeny na serwerze). `pnpm lint`, `typecheck`, `format:check`. Zrzuty: `scratchpad/offview/shots/10-12`.
- [x] 7. **SW i aktualizacja (P11).** SW bez zmian w zasadzie (nadal bez danych), ewentualnie tylko precache dodatkowych chunków widoku offline (sprawdzić, czy `/offline` HTML zawiera wszystkie potrzebne `/_next/static`). Nowy build przy niepustej kolejce: kolejka przeżywa i wysyła się. Weryfikacja: build A, zmiana offline, build B (`docker:up`), powrót sieci → zapis.
      Zrobione (2026-12-18): SW bez zmian w działaniu, tylko komentarze w `public/sw.js` (widok offline rysuje dane z IndexedDB, `/offline/dane` i `/offline/zmiany` nie przechodzą przez SW, nowy build nie kasuje danych offline, widok offline bez `import()`). Weryfikacja `scratchpad/update/update.mjs` (+ `server.sh stop|build|start` dla mojego serwera 7420) 10/10: build A, SW i migawka; `Network.clearBrowserCache` + offline: plan, przepis, porcje, zakupy, powrót — 13 plików `/_next/static`, wszystkie z cache SW, żaden spoza precache (18 plików); 2 zmiany offline w kolejce; przy urządzeniu offline serwer zatrzymany, build B, start; powrót sieci → widok offline wersji A wysyła kolejkę do wersji B, nowy SW przejmuje stronę, stary cache usunięty po aktywacji (pierwszy przebieg sprawdzał za wcześnie, w trakcie `activate`), Zjedzony i odhaczenie z wersji A w bazie; wpis kolejki ze `schemaVersion: 0` → usunięty z komunikatem „…Zmiana z poprzedniej wersji aplikacji.”; konsola bez błędów. Precache `/offline`: 14 plików z HTML, 765 KB (311 KB gzip), przed trybem offline 13 plików, 698 KB (289 KB gzip); większość to fonty. Dane po testach przywrócone (`offview/reset.mjs`, HTML 6 ekranów = przed). `pnpm lint`, `format:check`.
- [x] 8. **Docker i telefon:** `pnpm docker:up`, test po HTTPS (`tailscale serve`) na telefonie w trybie samolotowym (użytkownik), iOS Safari: IndexedDB w zainstalowanej PWA.
      Część serwerowa zrobiona (2026-12-18): `pnpm docker:up` (web i admin przebudowane, 200), `/offline` statyczna (`x-nextjs-cache: HIT`), `/offline/dane` i `/offline/zmiany` bez profilu 401, `tailscale serve`: web `https://mglowania-laptop.tail63e25f.ts.net/`, admin `:8443`. Playwright przez HTTPS (z pośrednikiem): `offview/offline.mjs` 32/32, `offview/sync.mjs` 27/27 (konflikt, SSE listy udostępnionej, P13), dane po testach przywrócone (`views/capture.mjs` = przed). Poprawka testu: po `setOffline(false)` widok offline sam się przeładowuje, test czeka na `load` (wyścig z `goto`). Test na telefonie (zainstalowana PWA, tryb samolotowy): użytkownik potwierdził „test na telefonie ok” (2026-12-18), po ponownym `pnpm docker:up` na jego prośbę (telefon wcześniej „nie mógł pobrać”; z komputera wszystko odpowiadało 200, przyczyna po stronie telefonu niepotwierdzona).
- [x] 9. **Dokumentacja i wersje:** ADR 011 (status przyjęta), `apps/web/CLAUDE.md` (PWA/offline), `docs/architecture.md`, changeset minor `@sano/web`, odhaczenie w „Kolejne zadania”. Potem `/review`, poprawki, commit (na prośbę), `/opisy`.
      Zrobione (2026-12-18): ADR 011 poprawiony w miejscu pod wdrożenie (wskaźnik profilu w `localStorage`, migawka `stale` po wysyłce, „Zmień profil” usuwa migawkę, kolejka zostaje; widok z nałożoną kolejką `withOfflineChanges` + `totalsByState` zamiast poprawiania migawki; `POST /offline/zmiany` zamiast Server Action z uzasadnieniem i decyzją użytkownika; Web Locks; komunikaty w `localStorage`; P13 przez zdarzenie `offline` i `error.tsx`; dziś z zegara urządzenia; rozmiar precache; dwie nowe alternatywy). `docs/architecture.md` (wstęp, tabela pakietów z `@sano/core/offline`, Route Handlers, przeliczanie porcji offline, diagram przepływu, punkt o trybie offline). `apps/web/CLAUDE.md` (PWA, nowy punkt „Tryb offline” z zasadami wspólnych widoków, `/offline` ○ bez `import()`, stałe z `@sano/core/offline` zamiast „tylko propsy”, `error.tsx`, licznik porcji offline). `packages/core/CLAUDE.md` (wejście `@sano/core/offline`, ESLint `offline.ts`). Changeset minor `@sano/web` (`.changeset/cyan-cities-bow.md`, jedno zdanie; `release:status`: web → 0.5.0 razem z czekającym patchem menu). „Kolejne zadania”: odhaczone.
- [x] 10. **Review i poprawki (2026-12-18).** Review: 2 błędy, 9 ryzyk, 11 uwag stylu; poprawione wszystkie poza S5 (stałe z `@sano/core/offline` w widokach online: zostaje, opisane) i S9 (wydajność migawki → „Dług techniczny”). B1: wynik wysyłki w jednej transakcji `settleChanges` (usuwa rozstrzygnięte wpisy, `applied` nanosi na migawkę przez `withOfflineChanges`, migawka `staleAt`; zastępuje `markSnapshotStale`), więc zapisane zmiany nie znikają z urządzenia przed pobraniem nowej migawki. B2: ADR pkt 2 i P3 („z list zakupów tylko przepisy”). R1: `pendingForce` w `SnapshotRefresher` (pętla `refreshOnce`). R2: `AbortSignal.timeout(15 s)` w wysyłce i pobraniu migawki (`OFFLINE_REQUEST_TIMEOUT_MS`). R3: 400/413/415 → partia usunięta z komunikatem „Serwer odrzucił zmiany (N)”, 5xx/brak sieci → zostaje (błąd infrastruktury na serwerze dalej przerywa partię; ponowienie jest bezpieczne, bo zapisane wpisy przechodzą jako `current === state`). R4: po `online` widok offline sprawdza `/manifest.webmanifest` (5 s) przed przeładowaniem. R5: `writeSnapshot(snapshot, requestedAt)` zapisuje tylko nowszą (`fetchedAt`, przy `staleAt` chwila żądania). R6: `syncing` w `OfflineApp` (przyciski stanu `pending`, odhaczanie `disabled`, zmiany ignorowane w trakcie wysyłki). R7: `ConflictError` przy `shoppingCheck` → nowy status `retry`, wpis zostaje. R8: `error.tsx` rozpoznaje tylko komunikaty sieciowe. R9: `safeDecode` id przepisu. S1: tytuł karty z `h1` i fokus na `h1` po nawigacji offline. S2: porcje listy offline `aria-describedby` podpowiedzi („Zmień” już przyciemnione przez `aria-disabled:opacity-40`). S3: komunikaty `{profileId, message}`, panel `sticky` zamiast `fixed`. S4: „dziś” od nowa przy `visibilitychange`. S6: komentarze. S7: usunięty `SyncOfflineChangesInput`. S8: ADR i JSDoc (`SameSite=Lax` nie chroni przed `:8443`, chroni wymóg JSON), limit ciała 256 KB (413). S10: `offline.snapshot|sync` w fasadzie `apps/web/CLAUDE.md`. S11: `forget-offline-profile.tsx`. ADR 011 uzupełniony. Weryfikacja na `next build` + `next start`: `offline.mjs` 32/32, `sync.mjs` 27/27, `actions.mjs` 17/17, `snapshot.mjs` 8/8, nowy `offview/review.mjs` 15/15 (B1, R4, S1, R9, R3, S3), `update/update.mjs` 10/10; online: HTML 6 ekranów = Docker 7410 (poza id akcji), dane po testach = przed. Lint, typecheck, `format:check`. Docker (7410) działa jeszcze w wersji sprzed poprawek z review.

## Pliki

- Nowe: `docs/decisions/011-offline-week.md`; `packages/core/src/application/meal-planning/offline.ts` (snapshot, sync, DTO), ewentualnie `packages/core/src/offline.ts` + `exports["./offline"]` (P6); `apps/web/src/app/offline/dane/route.ts`; `apps/web/src/features/offline/` (`store.ts`, `snapshot-sync.tsx`, `offline-app.tsx`, `outbox.ts`, `actions.ts`, `app-link.tsx`).
- Zmiany: `packages/core/src/composition/web.ts` (fasada `offline`), `packages/core/src/index.ts` (typy DTO), `apps/web/src/app/offline/page.tsx`, `apps/web/src/app/(app)/layout.tsx`, widoki `features/day-plan/*`, `features/recipes/*`, `features/shopping-list/*` (rozdział prezentacji), `apps/web/public/sw.js` (komentarze, ewentualnie precache), `sheriff.config.ts` / ESLint (nowe wejście `@sano/core/offline`), `apps/web/CLAUDE.md`, `docs/architecture.md`, ADR 009, ADR 010.
- Bez zmian schematu bazy.

## Ryzyka

- **Największy koszt to P4 (rozdział widoków).** Dziś część widoków ładuje dane i woła akcje w środku. Ryzyko regresji online: krok 4 osobno, z porównaniem zrzutów.
- **`/offline` musi zostać statyczna**, a jednocześnie mieć JS widoku offline. Chunki komponentów klienckich trafiają do jej HTML tylko, jeśli są w jej drzewie; dynamiczne importy mogłyby nie być w precache. Sprawdzić listę `/_next/static` z HTML po buildzie.
- **Router Next offline:** `next/link` w widoku offline pobierałby RSC (błąd sieci → pełna nawigacja → SW → znowu `/offline`, działa, ale wolno). Stąd `AppLink`/`pushState`.
- **iOS/Safari:** IndexedDB w PWA działa, ale Safari może usunąć dane witryny po ~7 dniach bez użycia (ITP). Kolejka może przepaść, jeśli aplikacja nie była otwarta przez tydzień; migawka też. Do ADR. `navigator.storage.persist()` prosimy, ale bez gwarancji.
- **Zegar i „dziś” offline:** dzień „dziś” w widoku offline z zegara urządzenia (strefa jak `APP_TIME_ZONE`? urządzenie zwykle w tej samej strefie). „Zjedzony” na przyszły dzień blokowany lokalnie wg `canMarkEaten` z migawki przeliczanego po dacie urządzenia; ostatecznie sprawdza domena przy sync.
- **Dwa profile na jednym urządzeniu:** migawka i kolejka per profil (klucz `profileId`); kolejka innego profilu niż w ciasteczku wysyłana dopiero po jego wybraniu (akcja bierze profil z ciasteczka, nie z wpisu).
- **Rozmiar migawki** przy 14 dniach × 8 posiłków z pełnymi przepisami (kroki, sekcje, zamienniki): zmierzyć w kroku 2; dziś seed jest mały.
- **Bezpieczeństwo:** endpoint migawki to dane profilu z ciasteczka, jak strony; bez logowania każdy w VPN może je pobrać (jak dziś strony). Sync nie przyjmuje `profileId` z ciała żądania.

## Weryfikacja

Na każdym kroku lint, typecheck, Sheriff. Core skryptami tsx w scratchpadzie. Web na `next build` + `next start` (SW nie działa w dev) i Playwright z `context.setOffline(true)` (oraz zatrzymanym serwerem: 502/timeout jak w ADR 009). Synchronizację sprawdza skrypt czytający bazę. Na końcu Docker i telefon (Android + iOS, tryb samolotowy) przez użytkownika.

## Pytania

1. **Co można zmieniać offline (P5):** (a) **stan posiłku + odhaczenia na listach** (rekomendacja); (b) też wybór przepisu (migawka musi mieć wszystkie opublikowane przepisy z grup szablonu, a lista zakupów offline by się nie przeliczyła); (c) tylko podgląd, bez zmian offline.
2. **Porcje przepisu offline (P6):** (a) **licznik działa, przeliczenie w kliencie przez domenę** (`@sano/core/offline`, rekomendacja, zgodne z online); (b) offline tylko porcje bazowe przepisu, licznik nieaktywny.
3. **Zakres dni (P3):** (a) **bieżący i następny tydzień (14 dni) + dni list zakupów** (rekomendacja); (b) tylko bieżący tydzień; (c) od dziś 7 dni.
4. **Konflikt stanu posiłku (P9):** (a) **odrzucić zmianę offline i pokazać komunikat** (rekomendacja, zgodne z dzisiejszą regułą „inna karta”); (b) ostatni zapis wygrywa (zmiana offline nadpisuje).
5. **Sieć znika na otwartej stronie online (P13):** (a) **komunikat z przyciskiem „Przejdź do trybu offline”** (rekomendacja, prościej); (b) przyciski stanu i odhaczenia od razu zapisują się do kolejki i działają dalej bez przełączania.
6. **Zdjęcia offline (P12):** (a) **bez zdjęć offline** (rekomendacja); (b) SW zapisuje miniatury 480w przepisów z migawki.

# Zakończone: web, dolne menu tylko przy wybranym profilu (zgłoszenie użytkownika 2026-12-16)

Błąd: dolne menu (Dzień / Zakupy / Profil) było widoczne na liście domowników (`ProfileChooser` na `/`, `/zakupy`, `/profil` bez ciasteczka profilu) i na `/profil/nowy`, a każda zakładka prowadziła z powrotem do wyboru.

- [x] 1. **Menu zależne od profilu:** `features/navigation/main-navigation.tsx` (server, `loadCurrentProfile()`, błąd odczytu → bez menu i `console.error`; odstęp pod paskiem zamiast `pb` na `body`), `TabBar` bez `TabBarLinks`. Changeset patch `@sano/web`.
- [x] 2. **Poprawki z review:** menu nie w root layoucie, tylko w grupie tras `app/(app)/` (`/`, `/posilek`, `/profil`, `/przepisy`, `/zakupy` przeniesione `git mv`), bo `/offline` musi zostać w pełni statyczna (ADR 009: SW zapisuje jej HTML przy instalacji; z menu w root layoucie czytała ciasteczko i bazę). Bez fallbacku w `<Suspense>`, żeby menu nie migało na wyborze domownika. Strona przepisu bez profilu też jest bez menu (zapisane w changesecie). JSDoc: menu odświeża się tylko po `redirect()`/`refresh()` z akcji profilu. `apps/web/CLAUDE.md` zaktualizowany (grupa tras, ścieżka SSE).
      Weryfikacja (2026-12-16): `pnpm --filter @sano/web build`: `/offline` znowu ○ (Static, przed poprawką ◐), `x-nextjs-cache: HIT` na `next start`. Playwright (`scratchpad/nav/nav.mjs`, `extra.mjs`, 390 px, `next start` 7420): bez profilu brak menu na `/`, `/zakupy`, `/profil`, `/profil/nowy`, przepisie; po wyborze profilu menu bez przeładowania, `aria-current` na Dzień/Zakupy/Profil; po „Zmień profil” menu znika; `/offline` bez menu także z profilem; konsola bez błędów. SSE `/zakupy/zdarzenia` po przeniesieniu: 401 bez profilu. Uwaga: po przeniesieniu tras typecheck sypał się na starych `.next/dev/types` (usunięty `apps/web/.next/dev`). Lint, typecheck, format.
- [x] 3. `/opisy` (ścieżki `apps/web/src/app/…` w `docs/learning/` są teraz `app/(app)/…`; zachowanie menu).
      Zrobione (2026-12-16): commit 0325319 (opis nawigacji, ścieżki `(app)`, pytanie 67 w `rozmowa.md`). Zostało tylko sprawdzenie opóźnienia menu na telefonie.
- Do sprawdzenia na telefonie (ryzyko z review): menu dochodzi strumieniem po odczycie profilu, przy zimnym starcie PWA może się pojawić z opóźnieniem.

# Zakończone: drobny dług techniczny: stała kcal w ostrzeżeniu, wspólny `next.config`, lżejszy obraz `migrate` (2026-12-17, commit 8c04109 i opisy 07c9912)

Źródło: „Dług techniczny” w tym pliku (review ostrzeżenia kcal S4 2026-12-03, `next.config.ts` przy trzeciej kopii, obraz `migrate` ~2 GB). Następne zadanie po tym: tryb offline tygodnia (osobny plan i ADR).

## Cel

1. Tekst ostrzeżenia kcal w adminie bierze współczynniki (4 / 9 kcal/g) z tej samej stałej domeny, z której liczy je reguła, więc tekst i obliczenie nie mogą się rozjechać.
2. Wspólna część `next.config.ts` web i admin jest w jednym miejscu, a każda aplikacja dopisuje tylko swoje różnice.
3. Obraz `migrate` (dziś 2,07 GB, cały workspace) zawiera tylko to, czego potrzebuje `prisma migrate deploy`.

Bez zmian widocznych dla użytkownika.

## Stan dziś (sprawdzone 2026-12-15)

- `KCAL_PER_GRAM = { protein: 4, fat: 9, carbs: 4 }` jest prywatne w `packages/domain/src/catalog/kcal-consistency.ts`. Tekst „4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu” jest wpisany w `apps/admin/src/features/products/kcal-warning.tsx` (komponent kliencki, korzysta z `@sano/core/format`).
- `apps/web/next.config.ts` (52 linie) i `apps/admin/next.config.ts` (48) są wspólne w ~80%: `loadEnvConfig` z roota, wersja z `package.json`, `allowedDevOrigins` (`scripts/dev-origins.ts`), `output: "standalone"`, `outputFileTracingRoot`, `cacheComponents`, `partialPrefetching`, `turbopack` z Tailwind. Web dodaje `APP_BUILD_ID` (ADR 009) i nagłówek `/sw.js`, admin limit `serverActions.bodySizeLimit` (ADR 008). Reguła z długu: wydzielić przy trzeciej kopii (dziś są dwie, pytanie 1).
- `Dockerfile`: `migrate` to `workspace` (całe repo + `pnpm install` wszystkich pakietów: Next, sharp, AWS SDK, Playwright-zależności narzędzi) + `CMD pnpm --filter @sano/db migrate:deploy`. Do migracji potrzeba tylko: `prisma` CLI (devDependency `@sano/db`), `prisma.config.ts` (importuje `dotenv` i `prisma/config`), `prisma/schema.prisma`, `prisma/migrations/`, silnik schematu Prismy i `openssl`.

## Propozycje

- **P1. Stała kcal:** domena eksportuje `KCAL_PER_GRAM`; `@sano/core/format` dostaje `formatKcalPerGram()` → „4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu” (łączy makro o tej samej wartości), a `kcal-warning.tsx` wstawia wynik. Tekst na ekranie bez zmian.
- **P2. Wspólny `next.config`:** `scripts/next-config-base.ts` (obok `dev-origins.ts`, ten sam sposób importu z rozszerzeniem `.ts`) z funkcją `baseNextConfig(appDir)`: env z roota, `APP_VERSION`, origins, standalone i tracing, Cache Components, Partial Prefetching, Turbopack z Tailwind. Aplikacje: `{ ...base, …różnice }` (web: `APP_BUILD_ID`, nagłówek `/sw.js`; admin: limit Server Actions). Komentarze z ADR przy różnicach zostają w aplikacjach.
- **P3. Obraz `migrate`:** nowy etap `migrate-deps` z `pnpm --filter @sano/db deploy` (z devDependencies, bo `prisma` CLI jest dev) do `/deploy`, a etap `migrate` na czystym `base` kopiuje tylko `/deploy` (pakiet `@sano/db` z jego `node_modules`, `prisma.config.ts`, schemat, migracje). `CMD` bez zmian w działaniu: `prisma migrate deploy`. Cel: poniżej ~600 MB (zostaje silnik Prismy, `typescript`, `tsx`, `eslint` z devDependencies `@sano/db`; da się zejść niżej osobnym `package.json` tylko z `prisma` i `dotenv`, pytanie 2).

## Plan

- [x] 1. **Stała kcal (P1):** eksport `KCAL_PER_GRAM` z domeny, `formatKcalPerGram` w `presentation/format.ts`, użycie w `kcal-warning.tsx`. Weryfikacja: Playwright admin (formularz produktu z kcal niezgodnymi z makro: tekst ostrzeżenia identyczny jak przed zmianą, wariant `live` i na stronie produktu), lint, typecheck.
      Zrobione (2026-12-15): `KCAL_PER_GRAM` eksportowane z `kcal-consistency.ts` i `index.ts` domeny, `formatKcalPerGram()` w `core/presentation/format.ts` (grupuje makro o tej samej wartości, liczba z „kcal/g” złączona twardą spacją), `kcal-warning.tsx` z formatera. Weryfikacja: `scratchpad/debt/kcal.mjs` (Playwright, formularz nowego produktu, 500 kcal przy makro 1/1/1): tekst w Dockerze (stara wersja, 7411) i na dev (7421) identyczny po ujednoliceniu spacji; lint, typecheck.
- [x] 2. **Wspólny `next.config` (P2):** `scripts/next-config-base.ts`, oba `next.config.ts` na nim. Weryfikacja: `pnpm build` obu aplikacji, porównanie wyniku `next build` (lista tras, `APP_VERSION` i `APP_BUILD_ID` w kodzie web, nagłówek `Cache-Control: no-cache` dla `/sw.js` na `next start`, upload zdjęcia > 1 MB w adminie na `next start` przechodzi), `pnpm dev` obu aplikacji startuje (allowedDevOrigins, `.env` z roota), lint, typecheck.
      Zrobione (2026-12-15): `scripts/next-config-base.ts` (`baseNextConfig(appDir, loadEnvConfig)`: env z roota, `APP_VERSION`, `allowedDevOrigins`, standalone i tracing, Cache Components, Partial Prefetching, Turbopack z Tailwind). Bez importów z `next`/`@next/env`, bo pnpm nie wynosi ich do roota i nie rozwiązałyby się z `scripts/`: `loadEnvConfig` przekazuje aplikacja, a typ `NextConfig` sprawdza aplikacja przy rozpakowaniu bazy. Web: `...base`, `env` z `APP_BUILD_ID`, nagłówek `/sw.js`; admin: `...base`, limit `serverActions.bodySizeLimit`. Weryfikacja: `pnpm build` obu aplikacji (standalone `server.js` jest, w bundlu web `sw.js?v=0.4.0-<build>`), `next start` web (7420): `/sw.js` z `Cache-Control: no-cache`; `next start` admin (7422): upload zdjęcia 2,7 MB (`scratchpad/debt/upload.mjs`) przechodzi, zdjęcie testowe usunięte; admin dev (7421) przeładował się po zmianie configu i odpowiada 200; web dev (7423) uruchomiony bez wczytanego `.env` renderuje profile z bazy (env z roota działa); lint, typecheck. Serwery zatrzymane.
- [x] 3. **Obraz `migrate` (P3):** etapy w `Dockerfile`. Weryfikacja: `docker compose build migrate`, rozmiar obrazu przed/po, `docker compose run --rm migrate` na bazie dev („No pending migrations”), test na pustej bazie (osobny kontener Postgresa w scratchpadzie: wszystkie migracje przechodzą), `pnpm docker:up` całości.
      Zrobione (2026-12-16): etap `db-deploy` (`FROM workspace`, `pnpm --filter @sano/db deploy /repo/out/db` ze skryptami i atrapą `DATABASE_URL`: postinstall `@prisma/engines` pobiera silnik schematu, postinstall pakietu generuje klienta; katalog dwa poziomy pod `/repo`, bo `tsconfig.json` ma `extends: ../../tsconfig.base.json`, a `prisma generate` go czyta, z `/deploy` błąd „File '../../tsconfig.base.json' not found”). Etap `migrate` na czystym `node:24-bookworm-slim` + `openssl`, bez pnpm (74 MB), `CMD node_modules/.bin/prisma migrate deploy`. `pnpm deploy` działa w pnpm 12 bez `inject-workspace-packages` (lokalnie wolno przez metadane z rejestru, w Dockerze 9 s ze store'u). Rozmiar: 2,07 GB → 836 MB (wariant na `base` z pnpm: 1,01 GB). Więcej się nie da bez zmian w `package.json`: sam obraz Node 333 MB, CLI Prismy z zależnościami (client, studio-core, effect, pglite, engines) ok. 250 MB; typescript/eslint/esbuild z devDependencies to ok. 50–80 MB (wycięcie wymagałoby `prisma` i `dotenv` w `dependencies`). Weryfikacja: `docker compose run --rm migrate` na bazie dev → „No pending migrations to apply” (11 migracji); pusta baza w tymczasowym `postgres:18-alpine` (sieć `sano-migtest`, usunięte po teście) → „All migrations have been successfully applied”, 11 wpisów w `_prisma_migrations`; `pnpm docker:up` → `migrate` i `garage-init` Exited 0, web i admin 200 (obrazy przebudowane z niezacommitowanymi krokami 1–2).
- [x] 4. **Dokumentacja:** odhaczenie trzech pozycji w „Dług techniczny”, komentarze w `Dockerfile`, ADR 002 (etap `migrate`), `scripts/` w `docs/conventions.md` albo `CLAUDE.md`, jeśli opisują `next.config`. Bez changesetu (bez zmian dla użytkownika; `pnpm changeset add --empty`, jeśli `release:status` się upomni). Potem `/review`, poprawki, commit (na prośbę), `/opisy`.
      Zrobione (2026-12-17): w „Dług techniczny” odhaczone trzy pozycje (kcal, `next.config`, obraz `migrate`); ADR 002 (obraz `migrate` z `pnpm deploy` na czystym Node, „Do ustalenia” zamknięte z rozmiarem i powodem, by nie schodzić niżej); ADR 006 (`APP_VERSION` przez `scripts/next-config-base.ts`); `docs/conventions.md` → „Struktura plików” (co jest w bazie `next.config`, dlaczego `loadEnvConfig` z parametru); komentarze w `Dockerfile` przy etapach `db-deploy` i `migrate`. Bez changesetu: `release:status` pokazuje tylko wcześniejszy `humble-crabs-punch.md` (web patch, poprawka menu z innej sesji). `pnpm format:check` czysty. Dalej: `/review`, poprawki, commit (na prośbę), `/opisy`.
      Review (2026-12-17, subagent `reviewer`): bez błędów, 7 ryzyk, 7 uwag stylu. Poprawione według rekomendacji: R1 podpowiedź progu w `settings-form.tsx` z `formatKcalPerGram()`, `MAX_KCAL_PER_100G = KCAL_PER_GRAM.fat * 100`; R2 `migrate` jako użytkownik `node` (`COPY --chown`, `USER node`); R3 komentarz, że `/.env` celowo nie istnieje; R4 `"sideEffects": false` w `@sano/domain` (zysk ok. 0,3 KB w web i adminie; komunikaty domeny w kliencie admina były już wcześniej przez `recipe-image.ts` w `@sano/core/format`); R5 JSDoc bazy `next.config` o płytkim łączeniu; S1 komentarz etapu `workspace`; S2 wspólny etap `node-openssl` dla `base` i `migrate`; S3 kolejność eksportów; S4 komentarz stałej; S5 założenia w JSDoc `formatKcalPerGram`; S7 jedna liczba w ADR 002. Zostają: R6 (lint `scripts/`), R7 (cache warstwy deploy), S6 (`docs/learning` → `/opisy`). Weryfikacja: lint, typecheck, format; `pnpm build` przed i po `sideEffects`; `next start` admina: podpowiedź w `/ustawienia` „(4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu)”; obraz `migrate` 836 MB, `uid=1000(node)`, baza dev „No pending migrations”, pusta baza „All migrations have been successfully applied”; `pnpm docker:up`: web i admin 200, tekst w ustawieniach w kontenerze ten sam.

## Pliki

- `packages/domain/src/catalog/kcal-consistency.ts`, `packages/domain/src/index.ts`, `packages/core/src/presentation/format.ts`, `apps/admin/src/features/products/kcal-warning.tsx`
- `scripts/next-config-base.ts` (nowy), `apps/web/next.config.ts`, `apps/admin/next.config.ts`
- `Dockerfile` (ewentualnie `.dockerignore`)
- `tasks/todo.md`, `docs/decisions/002-docker-deployment.md`, ewentualnie `docs/conventions.md`

## Ryzyka

- **`next.config` poza katalogiem aplikacji:** Next 16 ładuje `next.config.ts` natywnie przez Node (bez bundlera), import `scripts/*.ts` działa już dla `dev-origins.ts`, więc ten sam wzorzec. Trzeba sprawdzić, że `import.meta.dirname` w bazie wskazuje właściwy katalog aplikacji (przekazywany parametrem, nie liczony w `scripts/`).
- **`pnpm deploy` w pnpm 12:** dla pakietów workspace może wymagać `inject-workspace-packages=true` albo `--legacy`; `postinstall` (`prisma generate`) przy deployu potrzebuje atrapy `DATABASE_URL` jak dziś. `@sano/domain` (devDependency `@sano/db` od S8) trafi do deployu jako kopia: niegroźne, ale do sprawdzenia rozmiaru.
- **Silnik Prismy:** `migrate deploy` potrzebuje silnika schematu dla platformy obrazu (debian bookworm, openssl 3); deploy instaluje go tak samo jak dziś install.
- **Stała kcal w kliencie:** `@sano/core/format` trafia do bundla przeglądarki, więc importuje z domeny tylko stałą (domena jest czysta, bez serwerowych zależności).

## Weryfikacja

- Playwright admin (ostrzeżenie kcal), `pnpm build`, `next start` obu aplikacji, `docker compose build`/`run` dla `migrate`, migracje na pustej bazie.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`.

## Pytania

1. **`next.config`:** (a) **wydzielić teraz** (rekomendacja: wybrałeś to z listy długu, a dwie kopie już się rozjeżdżają w komentarzach); (b) zostawić do trzeciej kopii, jak mówi wpis w długu.
2. **Obraz `migrate`:** (a) **`pnpm deploy` pakietu `@sano/db`** (rekomendacja: bez nowego pliku zależności, rozmiar ok. kilkuset MB); (b) osobny minimalny `package.json` tylko z `prisma` i `dotenv` w etapie Dockera (mniejszy obraz, ale druga lista wersji do pilnowania przy aktualizacji Prismy).

# Zakończone: admin, linki z formularzy bez gubienia pól + S7, S8 z review odwołań (2026-12-15, commit 04637d1 i opisy po nim; S7 zamknięte bez zmian)

Źródło: „Dług techniczny” (linki w formularzach, review ostrzeżenia kcal R1, 2026-12-03) i „Kolejne zadania” (review odwołań S7, S8, 2026-12-10) w tym pliku.

## Cel

1. Admin w formularzu produktu albo przepisu może dodać brakującą miarę, grupę albo produkt i wrócić do formularza bez utraty tego, co już wpisał, a nowa pozycja pojawia się na liście wyboru bez przeładowania strony.
2. S7: przy zapisie przepisu z błędami odwołań w krokach admin widzi od razu także błąd reguł składników albo sekcji (np. „ten sam produkt dwa razy w części”), a nie dopiero po poprawieniu kroków.
3. S8: seed sprawdza odwołania w krokach regułami domeny (suma, reszta), a nie tylko własnym parserem.

## Stan dziś (sprawdzone 2026-12-15)

- Linki to zwykłe `<Link>` w tekście podpowiedzi: `product-form.tsx:191` (`/miary`), `recipe-form.tsx:265` (`/grupy`, tylko gdy grup nie ma), `recipe-form.tsx:347` (`/produkty`). Kliknięcie to nawigacja kliencka: stan formularza (`useState`) znika.
- Listy wyboru biorą się z propsów z serwera (`units` w `ProductForm`, `form.groups` i `form.products` w `RecipeForm`), a wpisane pola są w stanie komponentu. `router.refresh()` odświeży więc listy i zachowa pola.
- Pułapka: formularz przepisu ma `key={recipe.version}` (po własnym zapisie pola startują od zapisanej wersji), a ukryte pole `version` bierze wartość z propsów. Odświeżenie po cudzym zapisie przemontowałoby formularz (po cichu zgubione pola) i podmieniło wersję (zapis nadpisałby cudzą zmianę bez konfliktu). Formularz produktu ma podobny mechanizm statusu (sprawdzić w kroku 1).
- S7: `toDetails` w `save-recipe.ts` rzuca `ValidationError` z błędami kroków (znaczniki i `checkStepReferences`), zanim `Recipe.draft`/`update` sprawdzi resztę reguł. Te rzucają `DomainError` z jednym ogólnym komunikatem (bez ścieżki pola).
- S8: seed (`packages/db/prisma/seed.ts`, `stepTokens`) zamienia `{Produkt: 5}` na znaczniki prostym parserem i sprawdza tylko, czy produkt jest w części. Sumy i reszty nie sprawdza. `@sano/db` nie zależy od `@sano/domain`.

## Propozycje (do akceptacji, szczegóły w Pytaniach)

- **P1. Linki w nowej karcie + odświeżenie list po powrocie.** Link otwiera słownik w nowej karcie (`target="_blank" rel="noopener"`, ikonka i tekst dla czytnika „otwiera się w nowej karcie”). Formularz po powrocie do karty (`visibilitychange` → widoczna) robi `router.refresh()`: nowa miara, grupa albo produkt pojawia się na liście, a wpisane pola zostają. Wspólny mały komponent w `apps/admin` (`DictionaryLink` + hook `useRefreshOnReturn`), żeby trzy miejsca działały tak samo.
- **P2. Odświeżenie nie może ruszyć wersji formularza.** Wersja (`version` przepisu, oczekiwany status produktu) i klucz formularza zapamiętane przy wczytaniu i zmieniane tylko po własnym zapisie albo zmianie statusu, nie przy odświeżeniu list. Cudza zmiana w międzyczasie kończy się jak dziś konfliktem przy zapisie („odśwież stronę”), a nie cichą utratą pól.
- **P3. S7: jeden `ValidationError` z oboma zestawami.** `toDetails` nie rzuca od razu przy błędach kroków: sprawdza też pozostałe reguły przepisu (domena, na kopii szczegółów bez odwołań w krokach) i rzuca jeden `ValidationError` z błędami kroków przy polach i komunikatem reguły przepisu nad formularzem (`ValidationError` dostaje opcjonalny komunikat zamiast stałego „Popraw zaznaczone pola.”). Domena dostaje funkcję zwracającą błąd reguł bez rzucania (np. `recipeDetailsIssue(details)`), żeby core nie łapało wyjątków po tekście.
- **P4. S8: seed sprawdza odwołania domeną.** Po zbudowaniu kroków seed składa szczegóły przepisu i woła `checkStepReferences`; błąd przerywa seed z nazwą przepisu i kroku. Własna zamiana nazw na znaczniki zostaje (zamianę z adminowej składni robi core, a seed nie może zależeć od core), ale reguły są te same co w adminie. Wymaga zależności `@sano/db` (tylko seed) → `@sano/domain` (pytanie 3).
- **P5. Wersje:** changeset patch `@sano/admin` (linki i komunikat S7). S8 bez changesetu (seed nie jest częścią aplikacji).

## Plan

- [x] 1. **Linki (P1, P2):** komponent linku do słownika i odświeżenie list po powrocie w `apps/admin`, podmiana trzech linków, wersja i klucz formularza przepisu (i ewentualnie produktu) odporne na odświeżenie. Weryfikacja: Playwright 1280 px: wpisanie pól w nowym przepisie i w edycji → link otwiera nową kartę → dodanie grupy/produktu/miary w tej karcie → powrót → nowa pozycja na liście, pola zostają, zapis przechodzi; edycja tego samego przepisu w drugiej karcie w międzyczasie → po powrocie pola zostają, zapis kończy się konfliktem. Lint, typecheck.
      Zrobione (2026-12-15): **zmiana podejścia względem P1/P2:** zamiast `router.refresh()` całej strony (które przemontowałoby formularz przepisu przez `key={recipe.version}` po cudzym zapisie albo po zmianie statusu i wymagałoby zamrażania wersji) po powrocie do karty odświeżają się tylko listy słowników przez Server Actions tylko do odczytu: `loadMeasureUnitsAction` (`features/products/actions.ts`, `catalog.measureUnits.list`) i `loadRecipeOptionsAction` (`features/recipes/actions.ts`, grupy i produkty z `recipes.form`). Wspólne `features/forms/dictionary-link.tsx`: `DictionaryLink` (`target="_blank" rel="noopener"`, „↗” i „(otwiera się w nowej karcie)” dla czytnika) i hook `useDictionaryOnReturn(fromServer, load)` (`visibilitychange` → widoczna; nowe dane strony po własnym zapisie zastępują listę). Pola, klucz i wersja formularza bez zmian. Weryfikacja: `scratchpad/links/admin-links.mjs` (Playwright 1280 px, dev admin na 7421, pomocnik `links/db.mts`) 14/14: link miar otwiera nową kartę (strona formularza zostaje), dodana tam miara jest na liście w formularzu nowego produktu, wpisana nazwa zostaje; w edycji przepisu nowy opublikowany produkt (dodany w bazie) jest w liście składnika po powrocie, zmieniona nazwa zostaje; zapis tego przepisu w drugiej karcie → po powrocie pola zostają, a mój zapis kończy się konfliktem „Przepis zmienił się w międzyczasie”; konsola czysta; dane testowe usunięte. Link do `/grupy` (widoczny tylko bez grup) tym samym komponentem, nie testowany osobno. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`.
- [x] 2. **S7 (P3):** funkcja domeny z błędem reguł bez rzucania, `ValidationError` z opcjonalnym komunikatem, `toDetails` zbiera oba zestawy. Weryfikacja: skrypt core (zły znacznik + ten sam produkt dwa razy w części → jeden błąd z polem kroku i komunikatem o produkcie; same błędy kroków i same błędy składników jak dziś) i Playwright (oba komunikaty na ekranie naraz). Lint, typecheck.
      Zamknięte bez zmian w kodzie (2026-12-15, decyzja użytkownika). Skrypt `scratchpad/links/s7.mts` pokazał, że kolejność jest odwrotna niż w opisie S7: reguły składników i sekcji (produkt dwa razy w części, zamiennik = składnik, nazwy sekcji, czasy) sprawdza już zod w `recipe-input.ts` z błędem przy wierszu, przed zamianą odwołań w krokach, więc do `Recipe.create` z ogólnym komunikatem nic nie dochodzi. Duplikat + zły znacznik → tylko błąd zod przy wierszu, błąd kroku po jego poprawieniu; sam zły znacznik i za duża suma → błąd przy kroku. Funkcja domeny dla reguł bez odwołań byłaby martwym kodem (zod powtarza wszystkie reguły pól), a pokazanie błędów zod i kroków naraz wymagałoby zamiany odwołań na częściowo poprawnych danych przy małej korzyści. Zmiany z kroku wycofane.
- [x] 3. **S8 (P4):** zależność seeda od domeny, sprawdzenie odwołań w `seed.ts`. Weryfikacja: `pnpm db:seed` przechodzi; celowo zła suma w kopii seeda w scratchpadzie przerywa seed czytelnym błędem; `seed-check` (kcal 502,5) bez zmian.
      Zrobione (2026-12-15): `@sano/domain` (`workspace:*`) jako devDependency `@sano/db`; `seed.ts` liczy znaczniki kroków (`stepTokens` bez zmian), składa szczegóły w kształcie domeny (`domainIngredients`, sekcje z id z bazy) i woła `checkStepReferences` z nazwami produktów przed zapisem kroków; błąd przerywa seed komunikatem „Seed: przepis „…”: steps.N: …”. ADR 007 (wyjątek db → domain tylko w seedzie), `packages/db/CLAUDE.md`. Weryfikacja: `pnpm db:seed` przechodzi (te same dane); kopia seeda z `{Oliwa z oliwek: 500}` w kroku bulguru przerywa się błędem „steps.1: Krok 2: odwołania do „Oliwa z oliwek” z części głównej we wszystkich krokach przekraczają ilość podaną w składnikach; steps.2: …”, potem `pnpm db:seed` przywrócił dane; `tsc` w `packages/db` (obejmuje `prisma/`).
- [x] 4. **Dokumentacja i wersje:** `apps/admin/CLAUDE.md` (zasada linków ze słowników: nowa karta + odświeżenie, zamiast „nie dodawaj linków”), `docs/architecture.md` (S7: błędy kroków razem z regułami przepisu), `packages/db/CLAUDE.md` (seed sprawdza odwołania domeną), changeset patch `@sano/admin`, odhaczenie pozycji w „Dług techniczny” i „Kolejne zadania”. Potem `/review`, poprawki, commit (na prośbę), `/opisy`.
      Zrobione (2026-12-15): `apps/admin/CLAUDE.md` (zasada `DictionaryLink` + `useDictionaryOnReturn` zamiast „nie dodawaj linków”), changeset patch `.changeset/good-hats-clean.md` (`@sano/admin`), pozycja w „Dług techniczny” odhaczona, S7/S8 w „Kolejne zadania” odhaczone w krokach 2–3. `docs/architecture.md` bez zmian (S7 zamknięte bez zmian w kodzie), `packages/db/CLAUDE.md` i ADR 007 w kroku 3. Dalej: `/review`, poprawki, commit (na prośbę), `/opisy`.
      Review (2026-12-15, subagent `reviewer`): bez błędów, 6 ryzyk, 8 uwag stylu; poprawione za zgodą użytkownika wszystko poza S8 (`rel="noopener"` zostaje). R1 + R3: odświeżenie list tylko po kliknięciu `DictionaryLink` (flaga modułu do przeładowania strony), przy powrocie do karty (`visibilitychange`) albo okna (`focus`), jeden odczyt na powrót (1 s). R2: `merge` w `useDictionaryOnReturn`, w formularzu przepisu `keepMissingProducts` (produkt, który wypadł z listy, zostaje jako niewybieralny). R4: seed nadaje id sekcji przed zapisem i sprawdza wszystkie przepisy przed pierwszym zapisem przepisu. R5: lint `packages/db` (`eslint.config.mjs`, `no-restricted-imports` `@sano/*` w `src/`, skrypt `lint`, `eslint` i `typescript-eslint` w devDependencies). R6: komentarz w `catch`. S1: `useEffectEvent`. S2: `startTransition`. S3: props `form: pageForm`. S4: błąd parsera seeda z przepisem i ścieżką kroku (najpierw część, potem id produktu). S5: komentarz o sztucznych id. S6: „Pliki” i „Ryzyka” w tym planie. S7: osobny punkt w `apps/admin/CLAUDE.md`. Weryfikacja: `admin-links.mjs` 22/22 (nowe: bez kliknięcia linku brak odświeżenia, powrót przez `focus` okna, produkt zarchiwizowany w trakcie zostaje w wierszu i nie da się go wybrać w nowym), seed: zła suma i nieznany produkt przerywają seed z przepisem i krokiem, w bazie 0 przepisów; reguła lintu `db` odrzuca import `@sano/domain` w `src/`; `pnpm db:seed`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`.

## Pliki

- `apps/admin/src/features/forms/dictionary-link.tsx` (nowy: `DictionaryLink`, `useDictionaryOnReturn`), `features/products/product-form.tsx`, `features/products/actions.ts` (`loadMeasureUnitsAction`), `features/recipes/recipe-form.tsx`, `features/recipes/actions.ts` (`loadRecipeOptionsAction`)
- `packages/db/prisma/seed.ts`, `packages/db/package.json` (`@sano/domain`, `eslint`, `typescript-eslint`, skrypt `lint`), `packages/db/eslint.config.mjs` (nowy), `pnpm-lock.yaml`
- `apps/admin/CLAUDE.md`, `packages/db/CLAUDE.md`, `docs/decisions/007-module-boundaries-sheriff.md`, `.changeset/good-hats-clean.md`
- S7 bez zmian w kodzie (krok 2): `recipe.ts`, `errors.ts`, `save-recipe.ts` i `docs/architecture.md` nietknięte.

## Ryzyka (stan po review 2026-12-15)

- **Odświeżanie listy zamiast strony:** wersja, klucz i pola formularza zostają; cudza zmiana kończy się konfliktem przy zapisie (sprawdzone w Playwright). Odświeżenie tylko po kliknięciu linku do słownika, przy powrocie do karty (`visibilitychange`) albo okna (`focus`), jeden odczyt na powrót.
- **Pozycja wybrana w formularzu, która wypadła z listy** (np. produkt zarchiwizowany w innej karcie): zostaje jako niewybieralna (`keepMissingProducts`), zapis zgłosi ją przy polu. Usunięta grupa znika z wyboru.
- **Karta otwarta przed wdrożeniem nowej wersji:** stara Server Action nie istnieje, lista po cichu się nie odświeży (do przyjęcia, komentarz w kodzie).
- **Seed:** błąd odwołań przerywa seed przed zapisem przepisów; w bazie zostają wtedy tylko słowniki i produkty (seed i tak czyści dane przy następnym uruchomieniu).

## Weryfikacja

- Skrypty w scratchpadzie (core, seed), Playwright admin 1280 px z dwiema kartami.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`.

## Pytania

1. **Linki:** (a) **nowa karta + automatyczne odświeżenie list po powrocie** (rekomendacja); (b) nowa karta bez odświeżania, z przyciskiem „Odśwież listę” przy polu; (c) sam tekst „dodaj w słowniku miar” bez linku; (d) dodawanie miary/grupy/produktu w okienku na miejscu (większe zadanie, produkt ma pełny formularz i cykl publikacji).
2. **S7, komunikat reguły przepisu przy błędach kroków:** (a) **nad formularzem razem z „Popraw zaznaczone pola”** (rekomendacja); (b) tylko błędy pól, a reguła przepisu po poprawieniu kroków (dzisiejsze zachowanie, wtedy S7 zamykamy bez zmian).
3. **S8, zależność seeda od domeny:** (a) **`@sano/domain` jako devDependency `@sano/db`, używana tylko w seedzie** (rekomendacja, wpis w ADR 007); (b) bez nowej zależności: osobny skrypt sprawdzający dane po seedzie przez core (`pnpm db:seed` + `pnpm db:check`).

# Zakończone: lista zakupów z planu (2026-12-15, commit ab7e135 i opisy po nim, ADR 010)

Źródło: „Kolejne zadania” w tym pliku: „Po MVP: lista zakupów z planu (suma składników z wybranych dni, przeliczona na porcje)”. Referencja: `docs/reference/screens/08-day-plan.png` (link „lista zakupów” pod planem dnia); układ ekranu jest nasz.

## Odpowiedzi użytkownika (2026-12-14)

1. Zakres: **kilka opcji**: „Ten tydzień”, „14 dni”, „Wybrane dni” (pojedyncze dni).
2. Tylko zaplanowane posiłki (rekomendacja).
3. Porcje: **osobno dla każdego przepisu**.
4. Miara jak na ekranie przepisu, zaokrąglona do 0,5 (rekomendacja).
5. Odhaczanie: **zapis w bazie, z możliwością udostępnienia drugiej osobie**. Kiedyś dojdzie logowanie, więc udostępnianie ma się dać łatwo do niego dopasować (pytanie 8 rozstrzygnięte: profile, nie link).
6. Wejście: zakładka „Zakupy” + link pod planem dnia (rekomendacja).
7. Jedna bieżąca lista na profil (rekomendacja).
8. Udostępnienie profilowi, pod przyszłe logowanie.
9. Odświeżanie na żywo: **SSE** (decyzja 2026-12-14, po pytaniu o WebSocket): Route Handler `GET` ze strumieniem `text/event-stream`, powiadomienia o zmianie listy przez Postgres `LISTEN/NOTIFY`, a strona po sygnale robi `router.refresh()`. WebSocket odrzucony, bo Route Handlery Next go nie obsługują (wymagałby własnego serwera albo osobnego kontenera). Do kroków 3 i 4: port powiadomień w core, sprawdzić buforowanie przez `tailscale serve` i service worker.
10. Odhaczony zostaje odhaczony, bez oznaczenia zmiany ilości (rekomendacja).
11. **Zgoda na migrację z P12.**

## Cel

Użytkownik tworzy listę zakupów ze swojego planu: wybiera dni (ten tydzień, 14 dni albo pojedyncze dni), widzi przepisy z tych dni z liczbą porcji do kupienia (domyślnie tyle, ile posiłków, i może ją zmienić dla każdego przepisu) i jedną listę produktów z sumą gramów. Lista jest zapisana w bazie: odhaczenia i porcje widać po odświeżeniu, na innym urządzeniu i u drugiej osoby, której listę udostępniono. Lista niczego nie zmienia w planie ani w makro dnia.

## Stan dziś (sprawdzone 2026-12-14)

- Plan dnia (`DayPlan`) ma posiłki z `recipeId` i stanem `PLANNED | EATEN | SKIPPED`. Posiłek to zawsze 1 porcja (`MEAL_SERVINGS`). Dzień bez zapisu to podgląd z szablonu bez przepisów.
- `DayPlanRepository.findInRange` i `loadRecipesFor` (`core/application/meal-planning/day-plan.ts`) ładują plany, przepisy (bez filtra statusu) i produkty dla wielu dni.
- `scaleRecipe` przelicza część główną i sekcje (`ScaledIngredient`: gramy, miara, `measureQuantity`), zamienniki osobno. `Servings`: liczba całkowita 1..20 (`MAX_SERVINGS`).
- Formatowanie: `formatIngredientAmount` i `formatMeasure` (0,5) w `@sano/core/format`.
- Bez logowania: profil to domownik wybrany ciasteczkiem `sano-profile` (ADR 005), dostęp tylko po VPN. Produkty nie mają kategorii (działu w sklepie).
- Schemat: `Profile`, `DayPlan`, `MealSlot` itd.; listy zakupów nie ma.

## Propozycje (do akceptacji)

- **P1. Lista jako agregat w bazie:** `ShoppingList` w kontekście meal-planning: właściciel (profil), dni, porcje przepisów, odhaczone produkty, profile, którym udostępniono listę, wersja (kontrola równoległych zapisów jak w `DayPlan`). **Pozycje nie są zapisane, tylko liczone przy każdym odczycie** z planu i porcji. Zmiana planu (nowy przepis w czwartek) od razu zmienia listę, a zapisujemy tylko decyzje użytkownika: dni, porcje, odhaczenia, udostępnienie.
- **P2. Ile list:** jedna **bieżąca** lista na profil (właściciel). „Nowa lista” zastępuje poprzednią (z potwierdzeniem), bez historii list (pytanie 7).
- **P3. Dni (odpowiedź 1):** w formularzu trzy opcje, które dają zbiór dat zapisany w liście:
  - „Ten tydzień”: pon–nd tygodnia wybranego dnia (`weekOf`),
  - „14 dni”: od wybranego dnia (zwykle dziś) przez 14 kolejnych dni,
  - „Wybrane dni”: checkboxy dni z tego i następnego tygodnia (14 dni od poniedziałku tygodnia wybranego dnia).
    Reguła w domenie: 1–14 różnych dat, wszystkie w zakresie dat planu. Zmiana dni istniejącej listy zachowuje porcje i odhaczenia tam, gdzie pasują (porcje przepisów, których już nie ma, znikają).
- **P4. Posiłki (odpowiedź 2):** tylko zaplanowane (`PLANNED`) z przepisem z dni listy, u właściciela listy. Nad listą informacja „N posiłków bez przepisu w tych dniach”.
- **P5. Porcje przepisu (odpowiedź 3):** dla każdego przepisu z dni listy domyślnie tyle porcji, ile jest jego zaplanowanych posiłków (1 porcja na posiłek). Użytkownik zmienia porcje przyciskami −/+ przy przepisie (Server Action, zapis w liście), np. ugotuje 4 porcje dla rodziny, choć sam ma 2 posiłki. **0 porcji = nie kupuję** (np. resztki w lodówce), górna granica `SHOPPING_LIST_MAX_SERVINGS` (112, zmiana w kroku 1). Zapisujemy tylko porcje zmienione ręcznie, a przy przepisie widać „z planu: 2 posiłki”, z przyciskiem „Przywróć”. Gdy plan się zmieni, przepis z ręcznymi porcjami ich nie gubi.
- **P6. Sumowanie (domena, `buildShoppingList`):** przepis przeliczony na swoje porcje (`scaleRecipe`), klucz pozycji to produkt: gramy z części głównej i sekcji wszystkich przepisów się sumują. Zamienniki nie wchodzą (lekcja 2026-11-26). Kolejność alfabetyczna (pl). Przy pozycji lista przepisów, z których pochodzi, do rozwinięcia.
- **P7. Miara domowa (odpowiedź 4):** gramy zawsze. Miara tylko wtedy, gdy wszystkie wystąpienia produktu mają tę samą miarę. Zaokrąglenie do 0,5 przez `formatIngredientAmount`.
- **P8. Odhaczanie (odpowiedź 5):** checkbox przy pozycji, Server Action z wartością docelową (zaznacz / odznacz, nie „przełącz”, więc ponowienie jest bezpieczne), zapis po id produktu. Odhaczony produkt przekreślony (`muted`), zostaje na miejscu. „Wyczyść zaznaczenia”. Odhaczenie produktu, którego już nie ma na liście (zmiana planu), nie przeszkadza i znika przy zmianie dni.
- **P9. Udostępnianie (odpowiedź 5):** właściciel wybiera inne profile, którym udostępnia listę (checkboxy profili). Osoba z udostępnioną listą widzi ją w zakładce „Zakupy” pod swoją listą („Lista od: Ania”), może odhaczać i zmieniać porcje, ale nie zmienia dni ani udostępnienia i nie usuwa listy. Lista liczy się zawsze z planu właściciela. Bez logowania „druga osoba” to po prostu inny profil w tej samej aplikacji (VPN), więc dziś to wygoda, a nie zabezpieczenie.
  **Pod przyszłe logowanie:** udostępnienie wskazuje profil (osobę), a nie link z tokenem, więc po dodaniu kont wystarczy powiązać profil z kontem. Każdy use case listy dostaje „kto działa” (`actorProfileId`) z warstwy aplikacji (dziś ciasteczko `sano-profile`, potem sesja), nigdy z pól formularza, a uprawnienia (właściciel / osoba z udostępnieniem / brak dostępu) sprawdza domena (`ShoppingList.accessFor(actor)`). Logowanie zmieni wtedy tylko źródło `actorProfileId` w web, bez zmian w domenie, core i schemacie listy.
- **P10. Równoległe zmiany:** dwie osoby odhaczają w sklepie jednocześnie. Zmiany są bezwzględne (zaznacz produkt X, ustaw 3 porcje przepisu Y), więc konflikt wersji ponawiamy raz na świeżym stanie, jak w `changeDay`. Druga osoba widzi zmiany na żywo (SSE, odpowiedź na pytanie 9 i ADR 010).
- **P11. Web:** strona `/zakupy` (Server Component, `connection()` + `<Suspense>`): bez listy formularz „Nowa lista” (opcje dni z P3); z listą: dni listy z przyciskiem „Zmień dni”, przepisy z porcjami −/+, produkty z checkboxami, udostępnianie, „Nowa lista”. Nowa zakładka „Zakupy” w dolnym pasku i link pod planem dnia. Bez profilu: wybór profilu jak na `/`. Mobile-first, cele dotyku ≥ 44 px.
- **P12. Schemat (wymaga zgody, nowa migracja):**
  ```prisma
  model ShoppingList {
    id        String   @id @default(uuid()) @db.Uuid
    profileId String   @unique @db.Uuid   // właściciel, jedna bieżąca lista (P2)
    profile   Profile  @relation(fields: [profileId], references: [id], onDelete: Cascade)
    dates     DateTime[] @db.Date         // 1–14 dni (reguła w domenie)
    recipes   ShoppingListRecipe[]
    checked   ShoppingListCheck[]
    sharedWith ShoppingListShare[]
    createdAt DateTime @default(now())
    updatedAt DateTime @updatedAt         // wersja do kontroli równoległych zapisów
  }
  model ShoppingListRecipe {             // tylko porcje zmienione ręcznie (P5)
    listId   String @db.Uuid  // FK → ShoppingList, onDelete: Cascade
    recipeId String @db.Uuid  // FK → Recipe, onDelete: Cascade
    servings Int              // 0..112 (SHOPPING_LIST_MAX_SERVINGS)
    @@id([listId, recipeId])
  }
  model ShoppingListCheck {              // odhaczone produkty (P8)
    listId    String @db.Uuid // FK → ShoppingList, onDelete: Cascade
    productId String @db.Uuid // FK → Product, onDelete: Cascade
    @@id([listId, productId])
  }
  model ShoppingListShare {              // komu udostępniono (P9)
    listId    String @db.Uuid // FK → ShoppingList, onDelete: Cascade
    profileId String @db.Uuid // FK → Profile, onDelete: Cascade
    @@id([listId, profileId])
  }
  ```
  Daty jako `DATE[]`, bo to zbiór wartości bez własnych danych; porcje, odhaczenia i udostępnienia jako tabele z kluczami obcymi, żeby usunięcie przepisu (szkicu), produktu (szkicu) albo profilu sprzątało je kaskadą.

## Plan

- [x] 1. **Domena:** `meal-planning/shopping-list.ts`: agregat `ShoppingList` (dni 1–14 i w zakresie planu, porcje 0..20, odhaczenia, udostępnienia bez właściciela, uprawnienia właściciel / osoba z udostępnieniem, zmiany jako nowe obiekty), funkcje dni dla opcji P3, serwis `buildShoppingList` (P4–P7), port `ShoppingListRepository`, eksport w `index.ts`. Weryfikacja: skrypt w scratchpadzie (ten sam przepis w 2 posiłkach = 2 porcje; ręczne 4 porcje = gramy ×2; 0 porcji = przepis bez pozycji; produkt z części głównej i sosu się sumuje; pominięty, zjedzony i zamiennik nie wchodzą; ta sama miara → miara, różne → gramy; „Ten tydzień”, „14 dni”, „Wybrane dni”; 15 dni, 0 dni, porcje 21 → błąd; osoba z udostępnieniem nie zmienia dni), lint, typecheck, `sheriff verify`.
      Zrobione (2026-12-14): `meal-planning/shopping-list.ts` (agregat `ShoppingList`: `start/create/restore`, `accessFor`, `changeDates(actor, dates, kept)` z przycinaniem porcji i odhaczeń, `setServings/resetServings/setChecked/clearChecked/shareWith/assertCanDelete`; `shoppingDays(WEEK|FORTNIGHT|CHOSEN)`, `choosableShoppingDays`), `shopping-list-contents.ts` (`buildShoppingList`: tylko `PLANNED`, porcje ręczne albo liczba posiłków, suma po produkcie z części głównej i sekcji, bez zamienników, miara tylko przy jednej wspólnej, źródła per przepis, `mealsWithoutRecipe`), port `shopping-list-repository.ts` (`save(list, replaces?)`, `delete`), `ShoppingListId` w `ids.ts`, eksport w `index.ts`. **Zmiana względem P5:** górna granica porcji to `SHOPPING_LIST_MAX_SERVINGS` = 14 dni × 8 posiłków = 112, nie 20, bo domyślne porcje (liczba posiłków) mogą przekroczyć 20; przeliczenie przez `scaleRecipe` na 1 porcję × N, bez `Servings`. Weryfikacja: `scratchpad/shopping/domain-check.mts` (uruchamiany `pnpm exec tsx` z `packages/db`) 46/46, `pnpm lint` (z Sheriff), `pnpm typecheck`, `prettier --check`.
- [x] 2. **Baza:** modele z P12, migracja `shopping_lists`, `pnpm db:generate`, seed: lista pierwszego profilu na bieżący tydzień z jednym przepisem z ręcznymi porcjami, jednym odhaczeniem i udostępnieniem drugiemu profilowi. Weryfikacja: `migrate diff` pusty, kaskada po usunięciu profilu w skrypcie, seed przechodzi.
      Zrobione (2026-12-14): modele `ShoppingList` (`profileId @unique`, `dates DATE[]`, `updatedAt` jako wersja), `ShoppingListRecipe`, `ShoppingListCheck`, `ShoppingListShare` (klucze złożone, indeksy po drugiej kolumnie, kaskady do `Profile`, `Recipe`, `Product`) i relacje zwrotne; migracja `20261214094037_shopping_lists` (przejrzany SQL), `pnpm db:generate`, `migrate diff` pusty. Seed: szablon posiłków wspólny, drugi profil „Drugi domownik”, plan profilu „Domowy” na pon–śr bieżącego tygodnia (strefa `APP_TIME_ZONE`, środowa kolacja bez przepisu) i lista na cały tydzień (bulgur 4 porcje zamiast 3, banan odhaczony, udostępniona drugiemu profilowi). Weryfikacja: `pnpm db:seed`, `scratchpad/shopping/db-check.mts` (`pnpm exec tsx --env-file=../../.env` z `packages/db`) 12/12: dane seeda, kaskady (odbiorca, produkt, przepis, właściciel; w wycofanej transakcji), druga lista profilu odrzucona przez unikalność; lint, typecheck, prettier; web i admin odpowiadają 200, web pokazuje oba profile. Uwaga: działający `pnpm dev` trzyma stary klient Prisma: zrestartować przed krokiem 3.
- [x] 3. **Core:** repozytorium Prisma (zapis agregatu w transakcji, kontrola wersji), use case'y w module `shopping` fasady web: `get` (lista własna i udostępnione z pozycjami, DTO bez zaokrągleń), `create` (opcja dni), `changeDays`, `setServings`, `resetServings`, `setChecked`, `clearChecked`, `share`, `delete`; zod, ponowienie konfliktu raz. Weryfikacja: skrypt na bazie dev (wynik zgodny z ręcznym zsumowaniem; druga osoba odhacza i zmienia porcje, nie zmienia dni; równoległe odhaczenia dwóch produktów oba zapisane), lint, typecheck.
      Zrobione (2026-12-14): repozytorium `infrastructure/prisma/prisma-shopping-list-repository.ts` (wersja przez `updatedAt` jak w `DayPlan`, dzieci zastępowane w całości w transakcji, „Nowa lista” usuwa poprzednią w tej samej transakcji, P2002 → konflikt), mappery `toShoppingList`/`shoppingListChildren`. Port `application/shopping-list-events.ts` i implementacja `infrastructure/postgres-shopping-list-events.ts` (wysyłka `pg_notify` przez Prisma, jedno leniwe połączenie `pg` z `LISTEN` na proces; stan po review: `publish(profileId, origin?)`, `subscribe(profileIds)`, ponowne łączenie 2/4/8/15/30 s, opis w poprawkach z review niżej i w ADR 010), `composition/shopping-list-events.ts`. Zależność `pg` + `@types/pg` 8.23.1 w core; ESLint blokuje `pg` poza infrastructure/composition. Use case'y `application/meal-planning/shopping-list.ts` w module `createShopping` → fasada web `shopping.{get,create,changeDays,setServings,resetServings,setChecked,clearChecked,share,delete,watch}`; `profileId` = profil, który działa; brak dostępu = `NotFoundError("Lista zakupów")`; zmiany ponawiane raz po konflikcie; dni bez zapisu jako podgląd z szablonu (liczą się do „bez przepisu”). `changeDay` planu dnia wysyła powiadomienie (`PlanDeps.events`). Eksport `loadProfile`, `loadRecipesFor`, `planDate` z `day-plan.ts`. Weryfikacja: `scratchpad/shopping/core-check.mts` (z `packages/core`: `../db/node_modules/.bin/tsx --env-file=../../.env`) 40/40: sumy zgodne z niezależnym wyliczeniem z bazy, źródła, 21 posiłków bez przepisu, widok drugiej osoby, sygnał po odhaczeniu i po zmianie planu, brak sygnałów po wypisaniu, uprawnienia (druga osoba, obcy profil, nieznany profil, udostępnienie sobie), porcje 0 / przywróć / 113, równoległe odhaczenia z dwóch profili, zmiana dni z przycinaniem, walidacje, nowa lista bez zgody i z zgodą, usunięcie. Potem `pnpm db:seed` (dane przywrócone), `pnpm lint`, `pnpm typecheck`, `pnpm format:check`; web `/` 200.
- [x] 4. **Web:** `/zakupy` według P11 (nowa lista, dni, przepisy z porcjami, produkty z odhaczaniem, udostępnianie, listy od innych), zakładka „Zakupy”, link z planu dnia. Weryfikacja: Playwright 390 px (trzy opcje dni, porcje −/+ i „Przywróć”, odhaczenie po odświeżeniu, drugi profil widzi listę i odhacza, zmiana dni, „Nowa lista”, stan pusty, brak profilu), konsola czysta, zrzut ekranu do obejrzenia.
      Zrobione (2026-12-14): `app/zakupy/page.tsx` (bez profilu wybór profilu; bez listy formularz „Nowa lista zakupów”; własna lista i listy „Lista od: …”), `features/shopping-list/`: `actions.ts` (Server Actions, profil zawsze z ciasteczka, brak dostępu → komunikat „Tej listy już nie ma…”), `shopping-list-view.tsx` (dni, informacja o posiłkach bez przepisu, produkty z „Kupione N z M” i źródłami, przepisy z porcjami, dla właściciela `<details>`: Zmień dni, Udostępnij, Nowa lista, Usuń listę), `shopping-forms.tsx` (klient: `ItemToggle` z `useOptimistic`, `ServingsControl` −/+ i „Przywróć”, `DaysForm` z `Select` opcji i przyciskami dni `aria-pressed`, `ShareForm` z `MultiSelect`, `ListActionButton`), `live-refresh.tsx` (`EventSource` → `router.refresh()` z opóźnieniem 300 ms, odświeżenie po ponownym połączeniu). SSE: `app/zakupy/zdarzenia/route.ts` (`text/event-stream`, `retry: 3000`, komentarz co 25 s, sprzątanie po `abort`, bez profilu 401, więc `EventSource` się nie łączy ponownie). Service worker przepuszcza ten GET bez `respondWith`. Zakładka „Zakupy” (`CartIcon` w `@sano/ui`), link „Lista zakupów” pod planem dnia. Core: formatery `formatDayShort`, `formatShoppingDays`; eksport `SHOPPING_LIST_MAX_*` z `@sano/core` (do klienta tylko jako prop, bo `@sano/core` ma `server-only`); `option` w zod jako `z.string().pipe(z.enum(…))`. Błąd znaleziony w Playwright i poprawiony: formularze z wartością początkową z serwera (`ShareForm`, `DaysForm` zmiany dni) zachowywały stary wybór po „Nowa lista” → `key` z id listy i jej stanu. Weryfikacja: dev web na porcie 7420 (w Dockerze na 7410/7411 działa wdrożona wersja, nieruszana), `scratchpad/shopping/web-ui.mjs` (Playwright z `~/.npm/_npx/420ff84f11983ee5`, 390 px, dwa profile przez ciasteczko) 26/26: lista właściciela, widok drugiej osoby, odhaczenie przez drugą osobę widoczne u właściciela bez przeładowania (SSE), odhaczenie po przeładowaniu, porcje + i „Przywróć” (banan 3 x sztuka), „Wyczyść zaznaczenia”, zmiana dni na wtorek, błąd pustych dni, własna lista drugiej osoby, „Nowa lista” 14 dni zabiera udostępnienie na żywo, ponowne udostępnienie widoczne na żywo, bez profilu wybór profilu, link z planu dnia, konsola bez błędów; zrzuty `zakupy-wlasciciel.png`, `zakupy-druga-osoba.png`. Uwaga do testów: bez `networkidle` (SSE trzyma połączenie), po `pnpm db:seed` nowe id profili (`ids.mts`). Potem `pnpm db:seed`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`.
- [x] 5. **Dokumentacja i wersje:** ADR 010 (lista zakupów: pozycje liczone, nie zapisywane; udostępnianie profilom bez logowania), `docs/architecture.md` (model, reguły P3–P10), `apps/web/CLAUDE.md` (ekran `/zakupy`, zakładka, use case'y `shopping.*`), README, changeset minor `@sano/web`, odhaczenie pozycji w „Kolejne zadania”. Potem `/review`, poprawki, commit (na prośbę), `/opisy`.
      Zrobione dokumentacja i wersje (2026-12-14): `docs/decisions/010-shopping-list.md` (pozycje liczone z planu, dni, udostępnianie profilom pod przyszłe logowanie, równoległe zmiany, SSE + `LISTEN/NOTIFY`, alternatywy: snapshot, `localStorage`, link z tokenem, WebSocket, odpytywanie, zdarzenia w pamięci), `docs/architecture.md` (ShoppingList w modelu, przeliczanie dla listy, drugi Route Handler), `apps/web/CLAUDE.md` (ekran, zakładki, `shopping.*`, zasady listy), `packages/core/CLAUDE.md` (`createShopping`, port zdarzeń, `pg`), `CLAUDE.md` (odnośnik do ADR 010), README (funkcja, „Następne w kolejce”, spis ADR), changeset minor `.changeset/dull-papayas-hammer.md` (`@sano/web`), pozycja w „Kolejne zadania” odhaczona. Weryfikacja: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build` (`/zakupy` ◐, `/zakupy/zdarzenia` ƒ); `next start` na 7421: strumień SSE z `retry` i `change` po `pg_notify` właściciela u profilu z udostępnieniem, bez profilu 401; serwer zatrzymany. Dalej: `/review`, poprawki, commit (na prośbę), `/opisy`, `pnpm docker:up`.
      Review (2026-12-14, subagent `reviewer`): 4 błędy, 8 ryzyk, 7 uwag; poprawione za zgodą użytkownika wszystko poza R5 (przerwanie w trakcie otwierania strumienia: sprząta pierwszy heartbeat) i R7 (pusta lista dat tylko przy ręcznej zmianie w bazie). B1: słuchacz `LISTEN` łączy się ponownie co 2/4/8/15/30 s, dopóki ktoś słucha (też po `end`), i po sukcesie wysyła sygnał wszystkim. B2: subskrybent wypisany, gdy połączenie się nie uda. B3: przyciski dni z `formatWeekdayShort` i `formatDayOfMonth`. B4: porcje tylko dla przepisu z listy, zaznaczenie tylko produktu z pozycji (odznaczenie zawsze), `DomainError` „Tego już nie ma na liście”. R1: nieznany odbiorca → `ValidationError` przy `profileIds` (bez przekierowania do wyboru profilu). R2: powiadomienia też do odbiorców, którzy dostali albo stracili listę (udostępnienie, „Nowa lista”, usunięcie); `WatchShoppingLists` przelicza słuchanych właścicieli po sygnale na kanale profilu (przy tym znaleziony i poprawiony błąd: ta sama funkcja w nowej i starej subskrypcji znikała przy wypisaniu starej). R3: `origin` (identyfikator karty: `TabOriginProvider`, `OriginField`, `?karta=`), strumień karty pomija własne zmiany. R4: przycinanie odhaczeń przy zmianie dni liczone bez ręcznych porcji. R6 + S6: `publishAfterSave` po udanym zapisie, poza pętlą ponowień, błąd tylko logowany. R8: `key={data.own.id}`. S1: logika SSE w `features/shopping-list/events-stream.ts`. S2: `recipeId` w źródłach pozycji. S3: importy typów. S4: „Zmień dni” startuje od „Wybrane dni”, gdy lista nie jest tym tygodniem. S5: limit dat z `SHOPPING_LIST_MAX_DAYS`. S7: P10 i P12 w planie zgodne z ADR. ADR 010, `docs/architecture.md`, `apps/web/CLAUDE.md` zaktualizowane. Weryfikacja: `domain-check.mts` 46/46, `core-check.mts` 50/50 (nowe: B4, R1, R2 z pierwszym udostępnieniem na żywo i `origin`, R4, B1 przez `pg_terminate_backend` połączenia `LISTEN`: sygnał po ponownym połączeniu i kolejne zdarzenia), `web-ui.mjs` 28/28 (nowe: B3, S4), SSE z `?karta=` pomija własny `origin` i przepuszcza cudzy; `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`, `pnpm db:seed`.

## Pliki

- `packages/domain/src/meal-planning/shopping-list.ts`, `shopping-list-repository.ts` (nowe), `packages/domain/src/index.ts`
- `packages/db/prisma/schema.prisma`, nowa migracja, `packages/db/prisma/seed.ts`
- `packages/core/src/application/meal-planning/shopping-list.ts` (nowy), `dto.ts`, `meal-planning-module.ts`, ewentualnie `day-plan.ts` (wspólne `loadRecipesFor`); `packages/core/src/infrastructure/prisma/…` (repozytorium), `application/repositories.ts`, `composition/repositories.ts`, `composition/web.ts`
- `apps/web/src/app/zakupy/page.tsx`, `apps/web/src/features/shopping-list/*` (nowe), `features/navigation/tab-bar.tsx`, `features/day-plan/day-plan-view.tsx`
- `packages/ui` (ikona koszyka, jeśli jej nie ma)
- `docs/decisions/010-shopping-list.md`, `docs/architecture.md`, `apps/web/CLAUDE.md`, `README.md`, `.changeset/*`

## Ryzyka

- **Zakres:** zadanie urosło (agregat, 4 tabele, ~9 use case'ów, udostępnianie). Jeśli trzeba skrócić: udostępnianie jako osobny krok po reszcie (da się dodać bez zmiany pozostałych tabel).
- **Dni bez zapisu:** podgląd z szablonu nie ma przepisów, więc lista na przyszły tydzień jest pusta, dopóki użytkownik nie wybierze przepisów. Stan pusty musi to wyjaśniać.
- **Lista liczona na żywo:** odhaczony produkt może zmienić ilość po zmianie planu (np. 200 g → 300 g). Do rozważenia przy kroku 4: oznaczenie „zmieniło się od odhaczenia” wymagałoby zapisu gramów przy odhaczeniu (pytanie 10).
- **Wydajność:** 14 dni × do 8 posiłków to najwyżej ~112 posiłków i kilkadziesiąt przepisów, jeden odczyt planów, przepisów i produktów, bez problemu.
- **Bez logowania:** udostępnienie to tylko widok dla wybranego profilu; każdy w VPN może wybrać dowolny profil. Zapisać to wprost w ADR.
- **Next 16:** `searchParams` jako Promise, `connection()`, Server Actions z `useActionState`: sprawdzić w `apps/web/node_modules/next/dist/docs/` przed krokiem 4.
- **Restart dev** po `db:generate` (lekcja Prisma).

## Weryfikacja

- Skrypty domeny, bazy i use case'ów w scratchpadzie.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`.
- Playwright web 390 px, dwa profile, konsola bez błędów.

## Pytania (nowe, po odpowiedziach z 2026-12-14)

7. **Ile list na profil:** (a) **jedna bieżąca, „Nowa lista” ją zastępuje** (rekomendacja: zakupy robi się raz na tydzień, historia nic nie daje); (b) wiele list z nazwami i historią.
8. ~~Jak udostępnić~~: rozstrzygnięte 2026-12-14, innemu profilowi (pod przyszłe logowanie, P9).
9. **Odświeżanie u drugiej osoby:** (a) **po odświeżeniu strony i po każdej własnej akcji** (rekomendacja, bez dodatkowej infrastruktury); (b) automatycznie co kilka sekund, gdy strona jest otwarta (np. `router.refresh()` w interwale).
10. **Odhaczony produkt, którego ilość zmieniła się w planie:** (a) **zostaje odhaczony, bez oznaczenia** (rekomendacja dla MVP); (b) oznaczenie „ilość zmieniła się od odhaczenia” (zapis gramów przy odhaczeniu).
11. **Schemat z P12:** zgoda na nową migrację z czterema tabelami (`ShoppingList`, `ShoppingListRecipe`, `ShoppingListCheck`, `ShoppingListShare`)?

# Zakończone: odwołania do składników w krokach przepisu (2026-12-14, commit 30699a7 i opisy po nim)

Plan zaakceptowany 2026-12-10, odpowiedzi w „Odpowiedzi użytkownika”. Wszystkie kroki zrobione, po review i poprawkach, commit 30699a7, opisy w `docs/learning/` (Stan na 30699a7). Kontenery web/admin (7410/7411) mają stary kod: `pnpm docker:up`.

Źródło: „Kolejne zadania” w tym pliku: „W opisie przygotowania zróbmy możliwość dodania »referencji« do składnika (również zamiennika) wraz z ilością, ponieważ niektóre potrawy wykorzystują np. trochę oleju do jednej rzeczy + smażenia”.

## Odpowiedzi użytkownika (2026-12-10)

1. Zapis: „co będzie lepsze”. Wybrany znacznik w tekście kroku (P1, uzasadnienie tam).
2. Wskazać można **dowolny** produkt z całego przepisu, nie tylko z tej samej części (P2 poprawione).
3. **Sprawdzamy sumę** odwołań z ilością (P3 poprawione).
4. Wpisywanie w adminie: rekomendacja (znacznik z nazwą, podgląd na żywo, przycisk „Wstaw składnik”).
5. Wygląd w web: rekomendacja (pogrubione „nazwa (miara, gramy)” w treści kroku).
6. Wskazówki bez odwołań.
7. Odwołanie bez ilości = **reszta** (7a): gramatura wiersza minus odwołania z ilością; najwyżej jedno takie odwołanie na wiersz i tylko przy reszcie > 0.
8. Część bez prefiksu (8a): najpierw część kroku, potem jedyna inna część z tym produktem, a przy kilku — błąd z prośbą o prefiks (`{Sos jogurtowy / …}`, `{Główna / …}`).

## Cel

Admin może w treści kroku wstawić odwołanie do składnika albo zamiennika, z ilością albo bez niej, np. „Rozgrzej {Oliwa z oliwek: 5 g} na patelni”. Na ekranie przepisu w web odwołanie wygląda jak wyróżniony fragment tekstu, np. „Rozgrzej **oliwa z oliwek (1 łyżeczka, 5 g)** na patelni”. Ilość przelicza się na wybraną liczbę porcji tą samą proporcją co składniki. Odwołania niczego nie zmieniają w makro: to tylko opis, jak podzielić ilość, która już jest na liście składników.

## Stan dziś (sprawdzone 2026-12-10)

- Kroki to `string[]` w domenie (`RecipeDetails.steps`, `RecipeSection.steps`) i `String[]` w bazie (`Recipe.steps`, `RecipeSection.steps`). Reguły: `nonEmptyLines` (przycięte, niepuste, ≤ `RECIPE_LINE_MAX_LENGTH`).
- Id składników, zamienników i sekcji są nowe przy każdym zapisie (`toDetails` w `save-recipe.ts`). Stałym kluczem jest **produkt w danej części**: domena i indeksy w bazie pilnują, żeby produkt był najwyżej raz w części. Zamiennik: produkt raz na składnik, ale ten sam produkt może być zamiennikiem dwóch różnych składników jednej części.
- `scaleRecipe` przelicza składniki i zamienniki (`ScaledAmount`: gramy, miara, `measureQuantity`), a kroki przekazuje bez zmian. Formatowanie ilości: `formatIngredientAmount` w `@sano/core/format`.
- Admin: kroki w `LineListEditor` (textarea: część główna przez pole `step`, sekcje przez JSON). Web: `RecipeSteps` → `MarginList` z gołymi stringami.
- Respo nie ma odwołań w krokach (zrzuty 02, 04), więc to nasza decyzja.

## Propozycje (do akceptacji, szczegóły w Pytaniach)

- **P1. Zapis bez zmiany schematu:** odwołanie to znacznik w tekście kroku, a w bazie zapisujemy id produktu i gramy, np. `{{p:<productId>|5}}` (bez ilości: `{{p:<productId>}}`). Format znacznika należy do domeny: funkcje `parseStep` i `stepToText` zamieniają tekst na segmenty `{ text } | { productId, grams? }` i z powrotem. Kroki zostają `string[]`, więc mapper Prisma i migracje bez zmian. Alternatywa: kroki jako JSON z segmentami, czyli nowa kolumna i migracja danych. **Wybrany znacznik (odpowiedź 1),** bo JSON nie daje tu nic więcej: id składników i tak zmieniają się przy zapisie, więc klucza obcego do wiersza nie będzie w żadnym wariancie. Znacznik nie wymaga migracji danych, kroki zostają zwykłym tekstem w kolejności, a cały format (odczyt, zapis, reguły) leży w jednym miejscu w domenie. Przy JSON trzeba by przenieść kroki istniejących przepisów i zmienić mapper, a zysku dla użytkownika nie ma.
  Znacznik wskazuje część przepisu: `{{p:<productId>|<gramy>}}` w części głównej, `{{p:<productId>@<sectionId>|<gramy>}}` w sekcji. Id sekcji nadaje domena przy zapisie, a repozytorium zapisuje sekcje z tym samym id (`createMany` z `section.id`), więc znaczniki i sekcje zmieniają się razem w jednym zapisie.
- **P2. Co można wskazać (odpowiedź 2):** dowolny składnik albo zamiennik z **całego przepisu**, z dowolnej części (krok główny może wskazać jogurt z sosu i odwrotnie). Wskazanie to para (część, produkt), nie id wiersza, bo id zmieniają się przy zapisie. Produkt jest w części najwyżej raz jako składnik, więc para wskazuje jeden wiersz. Zamiennik: ten sam produkt może być zamiennikiem dwóch składników jednej części, wtedy odwołanie wskazuje pierwszy taki wiersz (miara i limit sumy z niego). Gdy produkt jest w części i składnikiem, i zamiennikiem innego składnika, wygrywa składnik.
- **P3. Ilość (odpowiedź 3):** opcjonalna, w gramach (gramy są źródłem prawdy), dla bazowej liczby porcji, jak gramatury składników. Ilość > 0. **Suma ilości wszystkich odwołań do jednego wiersza (ze wszystkich kroków przepisu) nie może przekroczyć gramatury wiersza.** Przykład: oliwa 10 g, odwołania 5 g i 7 g → błąd „Oliwa z oliwek: odwołania w krokach to 12 g, a w składnikach jest 10 g”. Suma mniejsza niż wiersz jest dozwolona: nie każdy gram musi być opisany w krokach. Odwołanie bez ilości: pytanie 7.
- **P4. Reguły zapisu (domena, `validDetails`):** znacznik poprawny składniowo, wskazana część istnieje, produkt jest w niej składnikiem albo zamiennikiem, ilość jak w P3. Błąd pojedynczego odwołania ma ścieżkę kroku (`steps.N` albo `sections.S.steps.N`), np. „Krok 3: w sekcji »Sos jogurtowy« nie ma produktu »Oliwa z oliwek«”. Błąd sumy ma ścieżkę ostatniego kroku, który ją przekracza, a treść podaje wiersz i obie liczby. Usunięcie składnika, do którego jest odwołanie, blokuje zapis tym błędem: bez cichego usuwania odwołań. Reguła działa także dla szkicu, bo dotyczy spójności danych, a nie kompletności przepisu.
- **P5. Przeliczanie (domena):** `scaleRecipe` zwraca kroki jako segmenty: tekst albo `ScaledAmount` (produkt, gramy × proporcja, miara z wiersza, `measureQuantity`). Makro odwołań nie wchodzi do sumy. Zaokrąglanie tylko w `@sano/core/format` (ta sama funkcja co ilość składnika).
- **P6. Admin, wpisywanie (odpowiedź 4):** w textarea admin pisze czytelny znacznik z nazwą produktu: `{Oliwa z oliwek: 5 g}` albo `{Oliwa z oliwek}` (wielkość liter bez znaczenia; nazwy produktów są unikalne w katalogu). Gdy produkt jest w kilku częściach, przed nazwą podaje się część: `{Sos jogurtowy / Oliwa z oliwek: 5 g}` (szczegóły w pytaniu 8). Use case zapisu zamienia nazwy na id produktu i sekcji, a formularz edycji zamienia id z powrotem na aktualne nazwy (zmiana nazwy produktu w katalogu nie psuje kroków). Pod polem kroku jest **podgląd na żywo**: jak krok wyświetli się w web, a błąd (nieznany produkt, za duża ilość) pokazuje się od razu (lekcja „wartości liczone z pól pokazuj na żywo”). Do tego przycisk „Wstaw składnik” przy kroku: lista produktów całego przepisu pogrupowana po częściach, pole gramów i podpowiedź „zostało X g” (gramatura minus odwołania z innych kroków), a znacznik trafia w miejsce kursora. Pod przyciskiem podpowiedź ze składnią.
- **P7. Web:** `RecipeSteps` renderuje segmenty: odwołanie pogrubione w formacie „nazwa (miara, gramy)” albo „nazwa (gramy)”, przeliczone przez `?porcje=`. Bez linku i bez JS.
- **P8. Zakres:** kroki części głównej i sekcji. Wskazówki zostają zwykłym tekstem.
- **P9. Seed:** w jednym przepisie oliwa dzielona między dwa kroki (np. bulgur: część do smażenia indyka, reszta do sosu) i jedno odwołanie bez ilości.

## Plan

- [x] 1. **Domena (`packages/domain/src/recipes`):** nowy `recipe-step.ts`: typy segmentów, `parseStep`/`stepToText` (format `{{p:<uuid>|<gramy>}}`, znak `{` poza znacznikiem zostaje tekstem), reguły P3/P4 w `validDetails` (wiersze całego przepisu po parze część + produkt, suma ilości na wiersz), `scaleRecipe` → `ScaledRecipe.steps` i `ScaledSection.steps` jako segmenty (P5), eksport w `index.ts`. Weryfikacja: skrypt w scratchpadzie (parsowanie i powrót do tekstu bez zmian, odwołanie z ilością i bez, 2→4 porcje = gramy ×2, makro bez zmian; błędy: produktu nie ma we wskazanej części, nieistniejąca sekcja, usunięty składnik, ilość 0, suma dwóch odwołań > wiersza, zepsuty znacznik; poprawne: krok główny wskazuje sos, odwołanie do zamiennika, suma = wiersz), lint, typecheck, `sheriff verify`.
      Zrobione (2026-12-10): `recipe-step.ts`: `StepReference` (`productId`, `sectionId?`, `grams?`), `StepSegment`, `parseStep`/`stepToText` (wyrażenie `{{p:<uuid>[@<uuid>][|<gramy>]}}`, reszta tekstu bez zmian), `checkStepReferences(details, productName?)` → `{ path, message }[]` (zepsuty znacznik `{{p:`, nieistniejąca sekcja, produktu nie ma we wskazanej części ani jako zamiennika, ilość > 0, suma na wiersz ≤ gramatura z tolerancją 1e-9, najwyżej jedna reszta, reszta > 0; błąd sumy/reszty przy ostatnim kroku z odwołaniem; „w tej sekcji” / „w części głównej” / „w sekcji „X”” zależnie od części kroku), `resolveSteps` (reszta = wiersz − odwołania z ilością; martwe odwołanie z `restore` znika zamiast wyłączyć ekran). Wiersz: składnik części, a bez niego pierwszy zamiennik z tym produktem. `validDetails` wywołuje `checkStepReferences` także dla szkicu (komunikat bez nazw: „wskazanego produktu”). `scaleRecipe` → `ScaledRecipe.steps` i `ScaledSection.steps` jako `ScaledStep` (segmenty `text` / `amount: ScaledAmount`), makro bez odwołań. Eksporty w `index.ts`. Core tymczasowo: kroki sekcji w `get-recipe-details.ts` z `recipe.sections[i].steps` (surowy tekst, do kroku 2). Weryfikacja: `scratchpad/refs/domain-check.mts` (tsx z `packages/core`) 38/38 OK: format w obie strony, poprawne odwołania (krok główny → sos, zamiennik, suma = wiersz, ułamki), błędy z ścieżkami (`steps.N`, `sections.0.steps.0`) i ten sam wyjątek w `Recipe.create` szkicu, przeliczanie 2→4 porcje (4 → 8 g, reszta 6 → 12 g, łyżeczka 0,8), jogurt bez ilości = 200 g, makro bez zmian, martwe odwołanie po `restore`. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify` czyste.
- [x] 2. **Core:** zamiana nazw na id przy zapisie (`save-recipe.ts`, znacznik `{Nazwa: 5 g}` / `{Nazwa}` / `{Sekcja / Nazwa: 5 g}`, rozstrzyganie części według pytania 8, liczby z przecinkiem przez `parseDecimal`, błąd „nieznany produkt” ze ścieżką kroku) i id na nazwy w `RecipeEditDto` (`admin-recipes.ts`; nazwa części tylko wtedy, gdy bez niej odwołanie wskazałoby inny wiersz). `RecipeDetailsDto.steps` i `RecipeSectionDto.steps` jako segmenty (`StepSegmentDto`: tekst albo `AmountDto`). `formatIngredientAmount` dla odwołań bez nowej logiki. Podgląd dla admina w `@sano/core/preview` (ta sama zamiana i reguły co przy zapisie, tylko na nazwach z formularza). Weryfikacja: skrypt przez `getAdminCore()`/`getWebCore()` (zapis z nazwami, odczyt do edycji z nazwami po zmianie nazwy produktu, web z `servings` 4, ścieżki błędów `steps.N` i `sections.S.steps.N`), lint, typecheck.
      Zrobione (2026-12-10): nowy `application/recipes/step-markup.ts` (bez `server-only`/`node:*`, używany też w przeglądarce): `markupParts` (części: `[0]` „Główna”, potem sekcje; produkty składników i zamienników), `markupContext` (nazwy produktów bez wielkości liter), `markupToStep` (`{Nazwa}`, `{Nazwa: 5 g}`/`: 2,5`, `{Część / Nazwa: …}`; każde `{…}` to odwołanie; podział po każdym `/`, bo nazwy mogą go zawierać; rozstrzyganie części wg 8a) i `stepToMarkup` (nazwa części tylko, gdy bez niej odwołanie wskazałoby inną część). `save-recipe.ts`: `toDetails` asynchroniczne (nazwy produktów z `findByIds`), nowe id sekcji przed zamianą znaczników, błędy zamiany i `checkStepReferences` jako `ValidationError` ze ścieżkami `steps.N` / `sections.S.steps.N` przed `Recipe.create`. `admin-recipes.ts`: kroki w `RecipeEditDto` jako tekst z nazwami. DTO: `StepSegmentDto` / `StepDto`, `RecipeDetailsDto.steps` i `RecipeSectionDto.steps` jako segmenty; `toAmountDto`/`toStepDto` przeniesione do `amount-dto.ts` (wspólne z podglądem). `@sano/core/preview`: `previewSteps(form, products)` → `{ steps, sections }` z segmentami (ilości dla porcji bazowych, `Recipe.restore` + `scaleRecipe` na produktach z opcji formularza) i błędem kroku (te same co zapis; niepełne wiersze pominięte). `@sano/core/format`: `formatStepReference` („oliwa z oliwek (1 x łyżeczka, 5 g)”, mała tylko pierwsza litera). Web (wcześniej niż w kroku 4, bo zmiana typu DTO): `recipe-steps.tsx` renderuje segmenty, odwołania w `<strong>`. Uwaga: błąd sumy trafia do ostatniego kroku z odwołaniem do wiersza, także gdy ten krok jest w sekcji, a za dużą ilość wpisano w kroku głównym; komunikat nie mówi, o oliwę z której części chodzi (do przemyślenia w kroku 3 przy podglądzie). Weryfikacja: `scratchpad/refs/core-check.mts` (fasady `getAdminCore()`/`getWebCore()`, baza dev) 24/24 OK: zapis z nazwami (przecinek, „Główna /”, krok główny → sos), edycja z nazwami i prefiksem tylko gdy trzeba, zapis formularza bez zmian = te same znaczniki (nowe id sekcji w znaczniku), web przy 4 porcjach (4 → 8 g, reszta 5 → 10 g, jogurt-reszta 50 → 100 g, tekst wokół odwołań), błędy ze ścieżkami (nieznany produkt, suma w kroku głównym i sekcji, niejednoznaczna część z przykładem, nieznana część, brak produktu w części, puste `{}`), podgląd (ilości, błąd sumy, niepełny wiersz, poprawny krok), zmiana nazwy produktu w katalogu; testowe przepisy usunięte (`scratchpad/refs/cleanup.mts`). `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify` czyste.
- [x] 3. **Admin:** podgląd kroku na żywo i błąd pod polem (`LineListEditor` dostaje opcjonalny podgląd), przycisk „Wstaw składnik” (produkty danej części z bieżących wierszy formularza, gramy, wstawienie w miejscu kursora), podpowiedź ze składnią, widok tylko do odczytu w `recipe-page.tsx`. Weryfikacja: Playwright 1280 px (wstawienie odwołania, także do sosu z kroku głównego, podgląd, błąd na żywo po usunięciu składnika i po przekroczeniu sumy, zmiana nazwy sekcji, zapis, ponowne wczytanie z nazwami, sekcja), konsola bez błędów, zrzuty.
      Zrobione (2026-12-10): Domena: błąd sumy / reszty przy **każdym** kroku z odwołaniem do wiersza (wcześniej tylko przy ostatnim), z dopiskiem „z części głównej” / „z sekcji „X”” gdy produkt jest w kilku częściach; `stepReferenceBalance` (wiersze do wskazania: część, produkt, zamiennik?, gramy, suma odwołań z ilością). Core: `referenceMarkup` w `step-markup.ts` (znacznik z nazwą części tylko gdy potrzebna); `previewSteps` zwraca też `references` (`ReferenceOption` z `markupByPart` dla każdej części kroku) i `withAmount`. Admin: nowy `step-reference-picker.tsx` (`StepPreviewLine`: „W aplikacji: …” z pogrubionymi odwołaniami + błąd na żywo, bez powtarzania błędu z serwera; `previewVisible` do `aria-describedby`; `StepReferencePicker`: `Select` „Składnik” z opcjami „Część: Produkt (zamiennik), zostało X z Y g” i pole „Ilość” (puste = reszta), „Wstaw” / „Anuluj”). `LineListEditor`: opcjonalne `stepTools`, `onTextsChange` także przy polu z nazwą, wstawianie w miejscu kursora (zaznaczenie z pola po utracie fokusu, potem fokus i kursor za znacznikiem w `useLayoutEffect`). `recipe-form.tsx`: stan kroków głównych, `previewSteps` przy każdym renderze, podpowiedź ze składnią (`STEPS_HINT`); `sections-editor.tsx`: `stepsPreview` i podpowiedź w krokach sekcji. `recipe-page.tsx` (archiwalny): odwołania `{…}` pogrubione. Weryfikacja: `domain-check.mts` 39/39 (oczekiwania błędów sumy na wszystkich krokach), `core-check.mts` 25/25 (opcje „Wstaw składnik” i prefiksy), Playwright admin dev 7421, 1280 px (`scratchpad/refs/admin-ui.mjs`) 15/15: wstawienie w miejscu kursora (fokus i kursor za znacznikiem), podgląd „oliwa z oliwek (1 x łyżeczka, 5 g)”, reszta na żywo 5 g → 4 g po odwołaniu z sosu, suma 25 > 10 na żywo przy krokach 2 i 4, z sosu do głównej `{Główna / Oliwa z oliwek: 1 g}`, z kroku głównego do sosu `{Jogurt naturalny}` bez części, nieznany produkt na żywo i po zapisie (komunikat raz), zapis i ponowne wczytanie z nazwami, konsola bez błędów, kroki bulguru przywrócone przez formularz (`pnpm db:seed` odrzucony przez klasyfikator jako czyszczenie bazy); widok archiwalny (`ro.mjs`, bulgur chwilowo zarchiwizowany i przywrócony, `ro-setup.mts`): odwołanie pogrubione. Zrzuty `admin-01-suma.png`, `admin-02-zapisany.png`, `admin-03-picker.png`, `admin-04-archiwalny.png`. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify`, `pnpm --filter @sano/admin build` czyste. Uwaga do testów Playwright: po `page.goto` czekać na `networkidle` przed `fill` (przed hydracją React nadpisuje wpisany tekst). Admin dev nadal działa na 7421.
- [x] 4. **Web i seed:** `RecipeSteps` z segmentami (P7), seed (P9). Weryfikacja: Playwright 390 px (odwołanie w kroku, `?porcje=4` podwaja ilość, przepis bez odwołań wygląda jak dziś), konsola bez błędów, zrzut; `pnpm db:seed`.
      Zrobione (2026-12-10): web `recipe-steps.tsx` zrobione już w kroku 2 (`renderStep`, `formatStepReference` w `<strong>`). Seed (`packages/db/prisma/seed.ts`): kroki z odwołaniami w składni formularza (`{Produkt}`, `{Produkt: 5}`, `{Sekcja / Produkt: 5}`, `Główna`), zamieniane w seedzie na znaczniki domeny funkcją `stepTokens` (seed nie importuje core; bez nazwy części = część kroku, produkt spoza części → wyjątek). Kroki zapisywane po utworzeniu sekcji (znacznik potrzebuje id sekcji). Bulgur: oliwa główna 10 g = 5 g do smażenia indyka (krok 2) + reszta do cukinii (krok 3, bez ilości), sos: „…z czosnkiem i oliwą: {Oliwa z oliwek: 5}”. Weryfikacja: `pnpm db:seed` (zgoda użytkownika), `scratchpad/refs/seed-check.mts`: seed przechodzi `checkStepReferences` i `Recipe.create`, formularz admina pokazuje `{Oliwa z oliwek: 5 g}` / `{Oliwa z oliwek}`, web 2 porcje 5/5/5 g, 4 porcje 10/10/10 g, kcal na porcję 502,5 bez zmian. Playwright web dev 7420, 390 px (`scratchpad/refs/web-ui.mjs`) 7/7: 3 pogrubione odwołania „oliwa z oliwek (1 x łyżeczka, 5 g)”, tekst wokół odwołania, brak surowych znaczników, `?porcje=4` → „(2 x łyżeczka, 10 g)” (reszta też), kcal bez zmian, owsianka bez pogrubień, konsola bez błędów; zrzuty `web-01-bulgur.png`, `web-02-kroki.png`. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify`, `pnpm --filter @sano/web build` czyste. Serwery dev 7420/7421 zatrzymane (PID z `ss`). Kontenery 7410/7411 mają stary kod: po commicie `pnpm docker:up`.
- [x] 5. **Dokumentacja i wersje:** `docs/architecture.md` (odwołania w krokach: format, reguły, przeliczanie), changesety minor `@sano/web` i `@sano/admin`, odhaczenie pozycji w „Kolejne zadania”. Potem `/review`, poprawki, commit (na prośbę), `/opisy`.
      Zrobione dokumentacja i wersje (2026-12-10): `docs/architecture.md` (Recipe: odwołania do składników w krokach — format znacznika, wskazany wiersz, reszta, reguły i ścieżki błędów, zapis w adminie z nazwami i rozstrzyganie części, podgląd i „Wstaw składnik”, web; reguły zapisu: limit 1000 znaków w obu postaciach; przeliczanie porcji: odwołania i reszta), changesety minor `.changeset/fair-coins-melt.md` (`@sano/web`) i `.changeset/clean-tigers-sleep.md` (`@sano/admin`), pozycja w „Kolejne zadania” odhaczona, README bez sekcji i odwołań w „Następne w kolejce”. Dalej: `/review`, poprawki, commit (na prośbę), `/opisy`, `pnpm docker:up`.
      Review (2026-12-14, subagent `reviewer`): 4 błędy, 8 ryzyk, 7 uwag; poprawione za zgodą użytkownika wszystko poza R5 (przerwanie w trakcie otwierania strumienia: sprząta pierwszy heartbeat) i R7 (pusta lista dat tylko przy ręcznej zmianie w bazie). B1: słuchacz `LISTEN` łączy się ponownie co 2/4/8/15/30 s, dopóki ktoś słucha (też po `end`), i po sukcesie wysyła sygnał wszystkim. B2: subskrybent wypisany, gdy połączenie się nie uda. B3: przyciski dni z `formatWeekdayShort` i `formatDayOfMonth`. B4: porcje tylko dla przepisu z listy, zaznaczenie tylko produktu z pozycji (odznaczenie zawsze), `DomainError` „Tego już nie ma na liście”. R1: nieznany odbiorca → `ValidationError` przy `profileIds` (bez przekierowania do wyboru profilu). R2: powiadomienia też do odbiorców, którzy dostali albo stracili listę (udostępnienie, „Nowa lista”, usunięcie); `WatchShoppingLists` przelicza słuchanych właścicieli po sygnale na kanale profilu (przy tym znaleziony i poprawiony błąd: ta sama funkcja w nowej i starej subskrypcji znikała przy wypisaniu starej). R3: `origin` (identyfikator karty: `TabOriginProvider`, `OriginField`, `?karta=`), strumień karty pomija własne zmiany. R4: przycinanie odhaczeń przy zmianie dni liczone bez ręcznych porcji. R6 + S6: `publishAfterSave` po udanym zapisie, poza pętlą ponowień, błąd tylko logowany. R8: `key={data.own.id}`. S1: logika SSE w `features/shopping-list/events-stream.ts`. S2: `recipeId` w źródłach pozycji. S3: importy typów. S4: „Zmień dni” startuje od „Wybrane dni”, gdy lista nie jest tym tygodniem. S5: limit dat z `SHOPPING_LIST_MAX_DAYS`. S7: P10 i P12 w planie zgodne z ADR. ADR 010, `docs/architecture.md`, `apps/web/CLAUDE.md` zaktualizowane. Weryfikacja: `domain-check.mts` 46/46, `core-check.mts` 50/50 (nowe: B4, R1, R2 z pierwszym udostępnieniem na żywo i `origin`, R4, B1 przez `pg_terminate_backend` połączenia `LISTEN`: sygnał po ponownym połączeniu i kolejne zdarzenia), `web-ui.mjs` 28/28 (nowe: B3, S4), SSE z `?karta=` pomija własny `origin` i przepuszcza cudzy; `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`, `pnpm db:seed`.
      Review (2026-12-10, subagent `reviewer`): 1 błąd, 11 ryzyk, 9 uwag; poprawione za zgodą użytkownika według rekomendacji. B1: nazwa „Główna” zarezerwowana (`MAIN_PART_NAME` w domenie, invariant w `validSections`, zod `sections.N.name`). R1: Enter w polu „Ilość” wstawia (bez wysyłki formularza), Escape zamyka. R2: zbyt długa liczba w znaczniku → zepsuty znacznik bez wyjątku (`parseStep`), w formularzu błąd „podaj ilość w gramach” (cytat skrócony do 20 znaków). R3: `toReference` najpierw całość jako nazwa produktu. R4: `renamePartInMarkup` + `renameSection` w `recipe-form.tsx` (`markupName` w `SectionRow`, edytory kroków z kluczem `stepsRevision`), sekcje bez nazwy poza listą „Wstaw składnik” (`markupByPart` = `null`). R5: limit 1000 znaków po zamianie → błąd przy kroku. R6: `useMemo` podglądu, `WeakMap` produktów domeny. R7: kontekst nazw podglądu tylko z produktów formularza. R8: `scaleRecipeSteps` osobno (plan dnia i listy bez kroków), odporne na brak produktu. R9: w bazie brak zwykłych klamer (`scratchpad/refs/braces.mts`), podpowiedź „Klamry { } zawsze oznaczają odwołanie” + docs. R10: wybór w pickerze po `część|produkt`. R11: `withAmount` → `null` dla złej ilości, błąd na żywo i „Wstaw” zablokowany, osobny komunikat o gramach w zapisie. S1: `remaining` w `stepReferenceBalance`, `formatGramsPrecise`. S2: `decimalInput` w `form-input.ts`. S3: komentarz w `resolveSteps`. S4: mała litera tylko w zwykłym słowie. S5: błąd podglądu w `aria-live="polite"`. S6: znacznik na końcu w polu bez fokusu. S7, S8, S9 → „Kolejne zadania”. Weryfikacja: `domain-check.mts` 46/46, `core-check.mts` 37/37, Playwright admin (`admin-ui.mjs`) 24/24 (w tym R1, R4 z pisaniem litera po literze, R10, R11, S6; konsola czysta; kroki z seeda przywrócone przez formularz), web (`web-ui.mjs`) 7/7, `seed-check.mts` bez zmian (502,5 kcal).

## Pliki

- `packages/domain/src/recipes/recipe-step.ts` (nowy), `recipe.ts`, `portion-calculator.ts`, `recipe-products.ts` (jeśli potrzebne), `index.ts`
- `packages/core/src/application/recipes/save-recipe.ts`, `recipe-input.ts`, `admin-recipes.ts`, `get-recipe-details.ts`, `dto.ts`; `packages/core/src/preview.ts`; ewentualnie `presentation/format.ts`
- `apps/admin/src/features/recipes/line-list-editor.tsx`, `recipe-form.tsx`, `sections-editor.tsx`, `recipe-page.tsx`, nowy komponent „Wstaw składnik”
- `apps/web/src/features/recipes/recipe-steps.tsx`
- `packages/db/prisma/seed.ts` (bez zmian schematu i migracji)
- `docs/architecture.md`, `.changeset/*`

## Ryzyka

- **Znacznik w tekście:** inne miejsca czytające `steps` jako gołe stringi pokażą `{{p:…}}`. Przed krokiem 4 trzeba znaleźć wszystkie użycia (`grep steps`: web, admin w trybie tylko do odczytu, opisy w `docs/learning`).
- **Limit długości kroku:** znacznik z UUID ma ~45 znaków, a w textarea admin widzi nazwę. `RECIPE_LINE_MAX_LENGTH` (1000) liczymy na tekście z nazwami (to, co widzi admin) czy na zapisanym? Rekomendacja: na zapisanym, z marginesem, bo `maxLength` w textarea i tak liczy tekst z nazwami.
- **Nazwy w znaczniku admina:** nazwy produktów są unikalne w katalogu (`Product.name @unique`), ale mogą zawierać `:` albo `/`, a nazwy sekcji są dowolne. Znacznik czytamy od ostatniego `:` (ilość) i pierwszego `/` (część), a gdy to nie daje wyniku, próbujemy całości jako nazwy. Trzeba sprawdzić nazwy w seedzie i bazie dev.
- **Zmiana nazwy sekcji w formularzu:** znaczniki z nazwą sekcji przestaną pasować. Podgląd na żywo pokaże błąd od razu; automatycznej podmiany w tekście kroków nie robimy (do przemyślenia przy kroku 3, jeśli okaże się uciążliwe).
- **Suma ze wszystkich kroków:** błąd dotyczy kilku kroków naraz, a pokazujemy go przy jednym. W podglądzie admina komunikat przy każdym kroku z odwołaniem do przekroczonego wiersza.
- **Zmiana składnika na inny produkt albo zmniejszenie gramatury:** stare odwołanie zablokuje zapis (P4, suma P3). To zamierzone, ale podgląd na żywo musi to pokazać przed zapisem.
- **Ścieżki błędów:** zod i domena muszą dawać te same ścieżki (`sections.S.steps.N`), inaczej błąd trafi do ogólnego komunikatu (jak w sekcjach).
- **Restart dev** po zmianach w seedzie i core.

## Weryfikacja

- Skrypty domeny i use case'ów w scratchpadzie.
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`.
- Playwright: admin 1280 px, web 390 px, konsola bez błędów.

## Pytania (wszystkie z odpowiedziami wyżej)

7. **Odwołanie bez ilości** (`{Oliwa z oliwek}`), przy sprawdzaniu sumy:
   - (a) **reszta** (rekomendacja): pokazuje to, co zostało po odwołaniach z ilością, np. oliwa 10 g, odwołanie 3 g w sosie, a w kroku smażenia `{Oliwa z oliwek}` pokaże „oliwa z oliwek (7 g)”. Najwyżej jedno takie odwołanie na wiersz i tylko wtedy, gdy reszta > 0. Pasuje do przykładu „trochę do jednej rzeczy + smażenie”.
   - (b) **wzmianka o całości**: pokazuje całą ilość ze składnika i nie liczy się do sumy (np. „dodaj {jogurt}”, gdy jogurt idzie w całości).
8. **Która część, gdy przed nazwą produktu nie ma nazwy części** (`{Oliwa z oliwek}`, a oliwa jest i w części głównej, i w sosie):
   - (a) **najpierw część kroku** (rekomendacja): krok sosu wskazuje oliwę z sosu. Gdy w części kroku tego produktu nie ma, a jest dokładnie w jednej innej części, bierzemy tę. Gdy jest w kilku innych, błąd „podaj część: {Sos jogurtowy / Oliwa z oliwek}”. Część główną wskazuje się jako `{Główna / Oliwa z oliwek}`.
   - (b) **zawsze błąd przy niejednoznaczności**: gdy produkt jest w kilku częściach, nazwa części jest wymagana, także w kroku tej samej części.

# Zakończone: sekcje przepisu (sos, dip, inny dodatek) (2026-12-10, commit 6c975bc i opisy po nim)

Plan zaakceptowany 2026-12-10, odpowiedzi w „Odpowiedzi użytkownika”. Wszystkie kroki zrobione, po review, commit 6c975bc, opisy w `docs/learning/` (Stan na 6c975bc), kontenery przebudowane (`pnpm docker:up`).

## Odpowiedzi użytkownika (2026-12-10)

1. Model P1/P6: tak (osobna tabela, część główna bez sekcji).
2. Makro: sos wlicza się do makro na porcję i do kcal w planie dnia.
3. Ten sam produkt w różnych częściach: tak, najwyżej raz w danej części.
4. Sekcja do publikacji: ≥1 składnik, kroki opcjonalne.
5. Kolejność w web: najpierw część główna, potem sekcje w kolejności z admina (składniki i kroki).
6. **Bez limitów** liczby sekcji i długości nazwy („zachowujemy zaufanie” do admina): nazwa tylko niepusta i unikalna w przepisie. P3 poprawione niżej.

## Cel

Przepis może mieć dodatkowe **sekcje**, np. „Sos czosnkowy”, „Dip”, „Marynata”. Admin wpisuje nazwę sekcji dowolnie, bez słownika. Każda sekcja ma własne składniki (z zamiennikami) i własne kroki przygotowania. Część główna przepisu działa jak dziś. Porcje są jedne dla całego przepisu: licznik porcji na ekranie przepisu przelicza składniki części głównej i wszystkich sekcji tą samą proporcją (`gramy × porcje / porcje_bazowe`).

## Stan dziś (sprawdzone 2026-12-10)

- Schemat: `Recipe.steps String[]`, `Recipe.tips String[]`, składniki w `RecipeIngredient` (`position`, `@@unique([recipeId, productId])`), zamienniki w `IngredientSubstitute`.
- Domena: `RecipeDetails { ingredients, steps, tips, … }`, reguły w `validDetails`/`validIngredients` (`recipe.ts`), `publicationIssues` (≥1 składnik, ≥1 krok), `referencedProductIds`, `checkRecipeProducts` (ścieżki błędów `ingredients.N…`), `scaleRecipe` (składniki + makro), `nutritionPerServing` (podgląd w adminie).
- Core: `recipeDetailsInput` (zod), `toDetails` w `save-recipe.ts`, DTO (`RecipeDetailsDto`, `RecipeEditDto`), `get-recipe-details.ts`, `admin-recipes.ts`, mapper i `PrismaRecipeRepository.save` (usuń i wstaw składniki).
- Admin: `recipe-form.tsx` → `IngredientsEditor` (JSON w ukrytym polu `ingredients`, sam liczy makro na porcję) i `LineListEditor` (kroki jako powtórzone pole `step`), widok tylko do odczytu w `recipe-page.tsx` (archiwalny).
- Web: `recipe-details.tsx` → `IngredientList`, `RecipeSteps` (kroki w `MarginList`, wskazówki).
- Respo (zrzuty 02, 04) ma jedną listę składników i jedną listę kroków, bez sekcji. Układ sekcji jest naszą decyzją.

## Propozycje (do akceptacji, szczegóły w Pytaniach)

- **P1. Model:** nowa tabela `RecipeSection { id, recipeId, name, position, steps String[] }` i pole `RecipeIngredient.sectionId` (null = część główna). Część główna zostaje w `Recipe` (`steps`) i w składnikach bez sekcji, więc istniejące przepisy nie wymagają przenoszenia danych. Wskazówki zostają wspólne dla całego przepisu. Czasy i porcje też.
- **P2. Domena:** `RecipeDetails.sections: readonly RecipeSection[]`, gdzie `RecipeSection { id, name, ingredients, steps }`. `Recipe.ingredients` zostaje dla części głównej, a nowe `allIngredients()` zwraca składniki wszystkich części (makro, produkty, kontrola katalogu).
- **P3. Reguły zapisu:** nazwa sekcji niepusta (po przycięciu), unikalna w przepisie bez rozróżniania wielkości liter, bez limitu długości i liczby sekcji (odpowiedź 6). Gramy > 0, kroki niepuste, zamienniki jak dziś. Produkt najwyżej raz **w danej części** (oliwa może być i w głównej, i w sosie).
- **P4. Publikacja:** część główna jak dziś (≥1 składnik, ≥1 krok). Każda sekcja musi mieć ≥1 składnik, a kroki sekcji są opcjonalne (np. „wymieszaj” można opisać w krokach głównych). Szkic może być niepełny.
- **P5. Makro:** makro na porcję liczone ze wszystkich części (sos też się je). Liczy to domena (`scaleRecipe`, `nutritionPerServing`), więc web, admin i plan dnia dostaną to samo.
- **P6. Unikalność w bazie:** `@@unique([recipeId, productId])` zamieniamy na `@@unique([recipeId, sectionId, productId])`. Uwaga: w Postgresie NULL ≠ NULL, więc dla części głównej (sectionId null) baza nie pilnuje powtórzeń. Robi to domena, a repozytorium zapisuje tylko agregat po walidacji. Alternatywa: sekcja główna jako wiersz `RecipeSection` (bez NULL), ale to migracja danych i przeniesienie `Recipe.steps`. Rekomendacja: P6 jak wyżej. _(Po review, R2: dodany indeks częściowy dla części głównej, więc baza też jej pilnuje; R3: złożony FK `(sectionId, recipeId)`.)_
- **P7. Admin, formularz:** pod „Kroki” część „Sekcje (np. sos, dip)” z przyciskiem „Dodaj sekcję”. Sekcja ma pole „Nazwa sekcji” (wolny tekst, podpowiedź „np. Sos czosnkowy, Dip, Marynata”), edytor składników (ten sam `IngredientsEditor`) i edytor kroków (ten sam `LineListEditor`). Ma też przyciski przesuń wyżej / niżej i usuń. Całe sekcje idą jako JSON w ukrytym polu `sections`, tak jak dziś składniki. Makro na porcję przechodzi z `IngredientsEditor` do formularza i liczy wszystkie części na żywo.
- **P8. Web, ekran przepisu:** w „Składniki” najpierw część główna, potem dla każdej sekcji podtytuł z nazwą (`h3`) i jej składniki. Licznik porcji jest jeden, nad całością. W „Jak to zrobić?” najpierw kroki główne, potem podtytuły sekcji z ich krokami. Numeracja kroków zaczyna się od 1 w każdej części.
- **P9. Seed:** jeden przepis z sekcją, np. bulgur z indykiem + „Sos jogurtowy” (jogurt naturalny, czosnek; brakujące produkty dopisać do seeda).

## Plan

- [x] 1. **Domena (`packages/domain/src/recipes`):** typ `RecipeSection`, `RecipeDetails.sections`, reguły zapisu (P3) i publikacji (P4), `allIngredients()`, `referencedProductIds`, `checkRecipeProducts` (ścieżki `sections.N.ingredients.M.productId`, `sections.N.name`), `scaleRecipe` → `ScaledRecipe.sections` (te same proporcje, makro ze wszystkich części), bez stałych limitów (odpowiedź 6). Weryfikacja: skrypt w scratchpadzie (przepis z sosem, 2→4 porcje: gramy sosu ×2, makro na porcję z sosem; złe przypadki: pusta nazwa, powtórzona nazwa, ten sam produkt dwa razy w jednej sekcji, publikacja z pustą sekcją), lint, typecheck.
      Zrobione (2026-12-10): `RecipeSectionId` (`shared/ids.ts`), `RecipeSection { id, name, ingredients, steps }` i `RecipeDetails.sections` (`recipe.ts`), `Recipe.sections`, `Recipe.allIngredients()` (główna + sekcje; `referencedProductIds` z niej). Reguły: `validSections` (nazwa przycięta, niepusta, unikalna `toLocaleLowerCase("pl")`, unikalne id), `validIngredients(list, labelPrefix, ids)` (produkt raz w danej części, id składników i zamienników unikalne w całym przepisie). Publikacja: każda sekcja ≥1 składnik, kroki sekcji opcjonalne. Przy okazji: `assertPublishable` zmniejszał cały komunikat (`toLowerCase`), co psuło nazwy sekcji („dip”) — teraz `lowerFirst` dla każdego braku. `scaleRecipe` → `ScaledRecipe.sections` (`ScaledSection`), `totalNutrition` ze wszystkich części (plan dnia, listy i admin liczą sos automatycznie). `checkRecipeProducts` przez `allParts` (ścieżki `sections.N.ingredients.M…`, role „zostaje w przepisie” liczone w całym przepisie, bo sekcje dostają nowe id przy zapisie). Core tymczasowo: `sections: []` w `mappers.ts` i `toDetails` (do kroków 2 i 3). Weryfikacja: `scratchpad/sections/domain-check.mts` (tsx z `packages/core`) 22/22 OK: porcje 2→4 (sos 200→400 g), makro z sosem = podgląd admina, makro na porcję niezależne od porcji, błędy (pusta i powtórzona nazwa, produkt 2× w sosie, pusty krok, powtórzone id), szkic z pustą sekcją się zapisuje, publikacja zablokowana, sekcja bez kroków publikowalna, przepis bez sekcji jak dawniej, ścieżka błędu archiwalnego produktu w sosie. `pnpm lint`, `pnpm typecheck`, prettier, `sheriff verify domain` czyste.
- [x] 2. **Schemat i repozytorium (zmiana schematu, do akceptacji):** model `RecipeSection` (kaskada z `Recipe`), `RecipeIngredient.sectionId` z kaskadą, zmiana unikalności (P6), migracja `recipe_sections` (SQL przejrzany przed zastosowaniem), `pnpm db:generate`. Mapper (`recipeInclude`, `toRecipe`), `PrismaRecipeRepository.save` (usuń i wstaw sekcje, potem składniki z `sectionId`). Seed (P9). Weryfikacja: `prisma migrate reset` na pustej bazie, seed, skrypt czytający przepis z sosem przez composition, zapis i odczyt sekcji; `prisma-product-repository` (gdzie użyty produkt) nadal widzi składniki sekcji.
      Zrobione (2026-12-10): `schema.prisma`: model `RecipeSection` (`name`, `position`, `steps`, kaskada z `Recipe`), `RecipeIngredient.sectionId` (kaskada z sekcji), `@@unique([recipeId, sectionId, productId])` + `@@index([sectionId])`. Migracja `20261210120000_recipe_sections` z `prisma migrate diff` (`migrate dev` odmawia w trybie nieinteraktywnym przez ostrzeżenie o unikalności), SQL przejrzany: drop starego indeksu, kolumna, tabela, indeksy, FK. `pnpm db:generate`. `mappers.ts`: `recipeInclude.sections` (po `position`), składniki rozdzielane po `sectionId`, `toIngredient`. `PrismaRecipeRepository.save`: usuń sekcje i składniki, `createMany` sekcji, składniki części z `sectionId` i `position` w obrębie części. Seed: produkty „Jogurt naturalny” (łyżka 20 g), „Czosnek” (ząbek 5 g), bulgur z sekcją „Sos jogurtowy” (jogurt, czosnek, oliwa — oliwa też w głównej) i krokiem „Podawaj polane sosem jogurtowym.”; bulgur bez grupy „Do 450 kcal” (z sosem 502,5 kcal na porcję). Weryfikacja: `prisma migrate reset --force` na bazie dev (zgoda użytkownika: baza w Dockerze to dev), wszystkie 10 migracji + seed; `scratchpad/sections/repo-check.mts` (tsx z `packages/core`, `sharedRepositories()`): odczyt sekcji, kolejność składników sosu, zapis ze zmianą kolejności sekcji i tym samym produktem w dwóch sekcjach, usunięcie składnika z sekcji, konflikt starej wersji, `products.usages` widzi składnik sosu, zapis bez sekcji czyści tabele — 11/11 OK; seed przywrócony po teście. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify` czyste. Uwaga: działające `pnpm dev` / kontenery web i admin mają stary klient Prisma — restart/`pnpm docker:up` przed sprawdzaniem UI (krok 4).
- [x] 3. **Core (use case'y, DTO):** `recipeDetailsInput.sections` (zod, błędy przy wierszach: powtórzona nazwa, produkt w sekcji), `toDetails`, `RecipeEditDto.sections`, `RecipeDetailsDto.sections` (nazwa, składniki przeliczone, kroki), `admin-recipes.ts` (`ingredientCount`, `hasArchivedProduct` ze wszystkich części), `get-recipe-details.ts`. Weryfikacja: skrypt przez `getAdminCore()`/`getWebCore()` (utworzenie, edycja, publikacja, odczyt z `servings`), lint, typecheck.
      Zrobione (2026-12-10): `recipe-input.ts`: `sectionInput` (nazwa przycięta, niepusta, bez limitu długości; składniki jak w głównej; kroki), `sections` **wymagane** (bez `default`: brak listy = złe żądanie, nie skasowanie sekcji), bez limitu liczby; `checkIngredientRows(list, basePath, ctx)` dla głównej i każdej sekcji, powtórzona nazwa sekcji (bez wielkości liter) → `sections.N.name`. `save-recipe.ts`: `toDetails` z sekcjami (nowe `RecipeSectionId`), `toIngredients`. DTO: `RecipeSectionDto` (web: `sectionId`, `name`, przeliczone składniki, kroki), `RecipeDetailsDto.sections`, `RecipeSectionEditDto` i `RecipeEditDto.sections`, `ingredientCount` ze wszystkich części. `get-recipe-details.ts`: sekcje z `scaleRecipe`, kroki po `sectionId` (mapa, bez indeksu). `admin-recipes.ts`: `toIngredientEditDto`, sekcje w formularzu, `allIngredients().length`. Admin `actions.ts`: `parseJsonList` dla ukrytych pól `ingredients` i `sections` (brak pola / zły JSON → `ValidationError`, nie pusta lista); formularz admina jeszcze nie wysyła `sections`, więc zapis w adminie do kroku 4 kończy się błędem „Brak listy sekcji” zamiast skasować sos. Weryfikacja: `scratchpad/sections/core-check.mts` (fasady `getAdminCore()`/`getWebCore()`) 17/17 OK: ścieżki błędów (`sections.1.name`, `sections.0.name`, `sections.0.ingredients.1.productId`, `…substitutes.0.productId`, `sections.0.steps.0`), brak listy sekcji odrzucony, tworzenie z pustą sekcją (szkic), formularz z sekcjami, braki do publikacji i odmowa publikacji, edycja i publikacja, `ingredientCount` 3, web: dip ×2 przy 4 porcjach, kroki sekcji, kcal na porcję z dipem (93,7) zgodny w szczegółach i na liście, bulgur z seeda; testowy przepis usunięty. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify` czyste.
- [x] 4. **Admin:** `SectionsEditor` (P7), `IngredientsEditor` i `LineListEditor` z prefiksem ścieżki błędów i bez własnego pola ukrytego w sekcji, makro na porcję na poziomie formularza, `readRecipeForm`/`parseSections` w `actions.ts`, widok tylko do odczytu w `recipe-page.tsx`. Weryfikacja: Playwright 1280 px (dodanie sekcji, nazwa, składnik, krok, makro na żywo rośnie po dodaniu składnika sosu, błędy przy polach sekcji, zapis i ponowne wczytanie, publikacja), konsola bez błędów, zrzuty.
      Zrobione (2026-12-10): `ingredients-editor.tsx` kontrolowany (`rows`/`onRowsChange`, `newKey` ze wspólnego licznika formularza, `pathPrefix` błędów, `legend`, `hint`, `emptyText`), bez ukrytego pola i bez makro; eksporty `toIngredientRows`, `previewAmount`, `toInputRow`, `NutritionSummary` („Na porcję (z sekcjami, bez zamienników)”). `line-list-editor.tsx`: `name` opcjonalne, `idPrefix`, `onTextsChange` (zmiana w zdarzeniu z bieżących wierszy, bez efektu). Nowy `sections-editor.tsx`: karta sekcji (nazwa z fokusem po „Dodaj sekcję”, ↑ ↓, „Usuń sekcję”, składniki, kroki sekcji), bez limitu liczby; po przesunięciu/usunięciu sekcji edytory sekcji dostają `IDLE` do następnego zapisu (stare ścieżki `sections.N` wskazywałyby inną sekcję). `recipe-form.tsx`: stan składników i sekcji w `RecipeFields` (startowe klucze z `toInitialRows`, bo React Compiler zabrania czytać ref przy inicjalizacji stanu), makro na żywo ze wszystkich części, ukryte pola `ingredients` i `sections`, sekcje pod „Kroki”. `recipe-page.tsx` (archiwalny): sekcje ze składnikami i krokami. Weryfikacja: admin dev na porcie 7421 (kontenery na 7410/7411 nieruszane), Playwright 1.61 z cache npx (`scratchpad/sections/admin-ui.mjs`, `admin-new.mjs`, `ro.mjs`), 1280 px: sos z seeda w formularzu, fokus w nazwie nowej sekcji, makro na żywo 502 → 533 kcal po składniku sekcji, po zapisie błędy przy polach (pusta nazwa, powtórzony produkt w sekcji) i zachowane pola, zapis z krokiem sekcji i przesunięciem sekcji → po odświeżeniu „Dip ziołowy, Sos jogurtowy”, kcal po zapisie = na żywo, usunięcie sekcji, nowy szkic bez sekcji zapisany (usunięty), widok archiwalny z sekcją (bulgur chwilowo zarchiwizowany i przywrócony), konsola bez błędów; zrzuty `admin-01…04*.png`. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm --filter @sano/admin build` czyste. Dane po testach jak z seeda.
- [x] 5. **Web:** `IngredientList` i `RecipeSteps` z sekcjami (P8). Weryfikacja: Playwright 390 px na przepisie z sosem i bez (przepis bez sekcji wygląda jak dziś), `?porcje=4` przelicza sos, konsola bez błędów, zrzut.
      Zrobione (2026-12-10): `recipe-details.tsx`: jeden licznik porcji, notka „Wartości odżywcze składników na 100 g.” raz nad wszystkimi listami (wyjęta z `IngredientList`), po składnikach głównych sekcje z `h3` i własną `IngredientList`. `recipe-steps.tsx`: `sections` (tylko z krokami), „Jak to zrobić?” pokazane, gdy kroki ma część główna albo którakolwiek sekcja, kroki sekcji pod `h3` w `MarginList` od 1. Weryfikacja: web dev na porcie 7420 (kontener 7410 nieruszany), Playwright 390 px (`scratchpad/sections/web-ui.mjs`) 8/8 OK: nagłówki „Czas i wartości odżywcze > Składniki > Sos jogurtowy > Jak to zrobić? > Sos jogurtowy”, 2 kroki sosu od 1, `?porcje=4` jogurt 150 → 300 g, kcal na porcję bez zmian (502 kcal, z sosem), owsianka bez sekcji jak dawniej, konsola bez błędów; zrzuty `web-01-bulgur.png`, `web-02-owsianka.png`. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm --filter @sano/web build` czyste.
- [x] 6. **Dokumentacja i wersje:** `docs/architecture.md` (model przepisu, reguły zapisu, przeliczanie porcji z sekcjami), changesety minor dla `@sano/web` i `@sano/admin`, odhaczenie pozycji w „Kolejne zadania”. Potem `/review`, poprawki, commit (na prośbę), `/opisy`.
      Zrobione dokumentacja i wersje (2026-12-10): `docs/architecture.md` (Recipe: sekcje, publikacja, reguły zapisu „w danej części”, ścieżki błędów sekcji, zapis agregatu z sekcjami i unikalnością `[recipeId, sectionId, productId]`, RecipeIngredient z `sectionId`, przeliczanie porcji i makro z sekcjami), changesety minor `.changeset/all-queens-brake.md` (`@sano/web`) i `.changeset/pink-loops-lie.md` (`@sano/admin`), pozycja „sos” w „Kolejne zadania” odhaczona. Review (2026-12-10, subagent `reviewer`): bez błędów blokujących, 6 ryzyk, 8 uwag stylu. Poprawione za zgodą użytkownika (wszystko poza R5, które zostaje: chowanie błędów sekcji po zmianie układu jak `useRowErrors`): - R1: `checkRecipeProducts` sprawdza rolę archiwalnego produktu w obrębie części (klucz części: `main` albo `section:<nazwa małymi>`), sekcja przemianowana/nowa wymaga opublikowanych produktów. - R2: indeks częściowy `RecipeIngredient_main_part_product_key` (`@@unique([recipeId, productId], where: { sectionId: null })`, preview `partialIndexes`). - R3: złożony FK `(sectionId, recipeId) → RecipeSection(id, recipeId)` + `@@unique([id, recipeId])` w `RecipeSection`. - R2 i R3 w tej samej, niezacommitowanej migracji `20261210120000_recipe_sections` (wygenerowana od nowa po `migrate reset` bez niej; poprzednia wersja SQL w `scratchpad/sections/migration-v1.sql`). Brak dryfu (`migrate diff` pusty). W bazie: drugi raz ten sam produkt w części głównej → błąd indeksu, składnik owsianki z sekcją bulguru → błąd FK. - R4: `save` zapisuje składniki i zamienniki dwoma `createMany`; 20 sekcji × 15 składników z zamiennikiem: utworzenie 341 ms, edycja 256 ms (`scratchpad/sections/big-save.mts`). - R6: `LineListEditor.setRows(next: Row[])` (bez updatera z efektem ubocznym). - S1 komentarz nad `RecipeIngredient`; S2 typ `LineListSource` (bez `name` wymagane `idPrefix` i `onTextsChange`); S3 `IngredientsEditor.headingLevel` (sekcje: `h4`/`h5`); S4 klucz `section.name` w widoku tylko do odczytu; S5 `ScaledSection.steps` (bez mapy w `get-recipe-details`); S6 nagłówek i pytanie 6 w tym planie; S7 komentarz w `recipe-input.ts`; S8 changeset web wspomina zmianę kcal w zapisanych dniach. - Dokumentacja: `docs/architecture.md` (role w obrębie części, indeks częściowy, złożony FK, `createMany`), `tasks/lessons.md` (Prisma: unikalność z NULL → indeks częściowy).
      Weryfikacja po poprawkach: `domain-check.mts` 27/27 (nowe przypadki R1 i S5), `repo-check.mts` 11/11, `core-check.mts` 17/17, Playwright admin 13/13 dwa razy (konsola czysta; fałszywy błąd hydracji z `caret: "hide"` w zrzutach — test ma `caret: "initial"`, zgodnie z lekcją), nagłówki sekcji `h4` pod `h3`, web 390 px 8/8. `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `sheriff verify`, `pnpm build` czyste. Baza dev po seedzie.
      Commit 6c975bc (2026-12-10, `release:status`: web i admin → 0.3.0 przy następnym wydaniu). `/opisy` (business-analyst, potem functional-analyst; BA bez błędów do poprawy): `docs/learning/` (przepisy, planowanie, przegląd, decyzja 15, słownik, rozmowa, otwarte pytania 17–20), „Stan na: 2026-12-10 (commit 6c975bc)”, linki i format sprawdzone. `pnpm docker:up`: web 7410 pokazuje „Sos jogurtowy”, admin 7411 ma „Nazwa sekcji”. Kontenery web/admin (7410/7411) mają stary kod i stary klient Prisma: po commicie `pnpm docker:up`.

## Pliki

- `packages/domain/src/recipes/recipe.ts`, `portion-calculator.ts`, `recipe-products.ts`, `nutrition-preview.ts` (jeśli potrzebne), `index.ts`
- `packages/db/prisma/schema.prisma`, nowa migracja `…_recipe_sections`, `packages/db/prisma/seed.ts`
- `packages/core/src/infrastructure/prisma/mappers.ts`, `prisma-recipe-repository.ts`
- `packages/core/src/application/recipes/recipe-input.ts`, `recipe-limits.ts`, `save-recipe.ts`, `dto.ts`, `get-recipe-details.ts`, `admin-recipes.ts`; ewentualnie `packages/core/src/preview.ts`
- `apps/admin/src/features/recipes/recipe-form.tsx`, `ingredients-editor.tsx`, `line-list-editor.tsx`, nowy `sections-editor.tsx`, `actions.ts`, `form-limits.ts`, `recipe-page.tsx`
- `apps/web/src/features/recipes/recipe-details.tsx`, `ingredient-list.tsx`, `recipe-steps.tsx`
- `docs/architecture.md`, `.changeset/*`

## Ryzyka

- **Zmiana unikalności (P6):** baza przestaje pilnować powtórzeń produktu w części głównej. Zostaje reguła domeny, a zapis idzie tylko przez agregat. Migracja usuwa stary indeks, więc istniejące dane przechodzą bez zmian.
- **Formularz admina:** `IngredientsEditor` ma 497 linii i sam liczy makro. Wyniesienie makro wyżej i prefiksy ścieżek błędów to największa zmiana. Trzeba pilnować `useRowErrors` (fokus na błędzie w zagnieżdżonych wierszach) i resetu formularza w React 19 (pola kontrolowane, `submitWithoutReset`).
- **Ścieżki błędów:** te same reguły w zod (błąd przy wierszu) i w domenie (`sections.N…`) muszą zwracać zgodne ścieżki, inaczej błąd trafi do ogólnego komunikatu.
- **Plan dnia:** makro posiłku liczy się z `scaleRecipe`, więc przepisy z sosem zmienią kcal w planie. To zamierzone (P5), ale zapisane dni pokażą nowe wartości po dodaniu sosu do przepisu.
- **Restart dev po `db:generate`** (lekcja z 2026-11-27).

## Weryfikacja

- Skrypty domeny i use case'ów w scratchpadzie (porcje, makro, reguły, ścieżki błędów).
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`.
- `prisma migrate reset` + seed na pustej bazie.
- Playwright: admin 1280 px (formularz z sekcjami), web 390 px (ekran przepisu z sekcjami i bez, `?porcje=`), konsola bez błędów.

## Pytania

1. **Model (P1, P6):** sekcje jako osobna tabela, a część główna bez zmian (rekomendacja)? Czy wolisz, żeby wszystko było sekcjami, a główna była sekcją bez nazwy (to wymaga migracji danych)?
2. **Makro (P5):** czy sos ma się wliczać do makro na porcję i do kcal w planie dnia? Rekomendacja: tak.
3. **Ten sam produkt (P3):** czy oliwa może być i w części głównej, i w sosie? Rekomendacja: tak, ale najwyżej raz w danej części.
4. **Kroki sekcji (P4):** czy sekcja do publikacji wymaga tylko ≥1 składnika (kroki opcjonalne)? Rekomendacja: tak.
5. **Układ w web (P8):** czy sekcje mają być po części głównej, w kolejności ustawionej przez admina, zarówno w składnikach, jak i w krokach? Alternatywa: kroki sekcji przed głównymi (sos często robi się najpierw). Rekomendacja: kolejność z admina, sekcje po części głównej.
6. **Limity (P3):** czy wystarczy najwyżej 5 sekcji i nazwa do 60 znaków? _(Odpowiedź 6: bez limitów, patrz „Odpowiedzi użytkownika”.)_

# Zakończone: PWA web (ręczny service worker) + HTTPS w VPN (2026-12-09, commity 1fbc151 i opisy po nim)

Zakres: instalowalna aplikacja web (manifest, ikony, service worker) i HTTPS w VPN. **Bez trybu offline tygodnia** (osobne zadanie, wymaga ADR o przeliczaniu porcji na kliencie).

## Cel

Web da się dodać do ekranu głównego telefonu i otwiera się jak aplikacja (pełny ekran, własna ikona, kolor motywu). Bez sieci zamiast błędu przeglądarki pokazuje stronę „Brak połączenia”. Web i admin działają po HTTPS w VPN, bo poza `localhost` service worker wymaga HTTPS (ADR 002, „Do ustalenia”).

## Stan dziś (sprawdzone 2026-12-09)

- `apps/web/public/` i `apps/admin/public/` są puste. Nie ma manifestu, ikon (tylko `favicon.ico`) ani service workera.
- `layout.tsx` web ustawia `themeColor` (`THEME_COLOR` z `@sano/ui`, `#fbfcfd`) i bezpieczny obszar na dole. Nie ma `appleWebApp`.
- Next 16.4.6, `next build` na Turbopacku, `output: "standalone"`, `cacheComponents`, `partialPrefetching`.
- Serwist 9.6.0: `@serwist/next` jest pluginem webpacka, a dla Turbopacka jest `@serwist/turbopack` (SW budowany esbuildem i serwowany przez Route Handler, peer `esbuild`).
- Zdjęcia (`/zdjecia/[plik]`) mają już długi `Cache-Control` (`RECIPE_IMAGE_CACHE_CONTROL`), więc wystarczy cache HTTP przeglądarki i SW nie musi ich trzymać.
- Na tej maszynie jest Tailscale (`*.tail63e25f.ts.net`), a `scripts/dev-origins.ts` już go obsługuje. Nie ma Caddy ani nginx.
- Dokumentacja: `apps/web/node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md`, `.../03-file-conventions/01-metadata/manifest.md`. Push i własny przycisk instalacji pomijamy (Next ich nie zaleca, na iOS nie działają).

## Odpowiedzi użytkownika (2026-12-09)

1. VPN to Tailscale → `tailscale serve` (P1). Serwer to ten laptop (`*.tail63e25f.ts.net`).
2. Admin też po HTTPS (P6, port 8443).
3. Logo nie ma → 3 warianty SVG, wybrany **A: monogram „S”** (atrament na kratce z czerwonym marginesem).
4. „Napiszmy” → **service worker piszemy ręcznie, bez Serwista** (bez zależności, spike odpada). Biblioteka wraca pod dyskusję przy trybie offline tygodnia.
5. „Tryb offline i tak robimy, jak uważasz” → decyzja: teraz tylko strona „Brak połączenia” (P2). Ostatni plan offline zrobimy w zadaniu trybu offline (IndexedDB, synchronizacja), żeby nie budować tymczasowego cache HTML, który i tak zostałby zastąpiony.

## Propozycje

- **P1. HTTPS przez `tailscale serve` na serwerze.** Certyfikat Let's Encrypt dla `*.ts.net`, któremu telefony ufają bez instalowania własnego CA. Web na `https://<host>.ts.net/`, admin na `https://<host>.ts.net:8443/`. Proxy działa poza Compose (Tailscale na hoście), a porty 7410/7411 zostają dla LAN. Alternatywa to Caddy w Compose z wewnętrznym CA, ale wtedy każdy telefon musi zainstalować certyfikat główny (na iOS to kilka kroków w ustawieniach).
- **P2. Service worker tylko z minimalnym cache:** precache statycznych zasobów (`/_next/static`, ikony, strona offline), nawigacje zawsze z sieci (`NetworkOnly`), a bez sieci strona `/offline`. HTML i dane planu nie trafiają do cache, więc plan nigdy nie jest nieaktualny. Server Actions bez zmian.
- **P3. Aktualizacja SW:** `skipWaiting` + `clientsClaim`, nowa wersja przejmuje stronę od razu, bez komunikatu „odśwież”. Nie ma danych offline, więc nic nie ginie.
- **P4. SW tylko w buildzie produkcyjnym** (`next build`/`start`, Docker). W `pnpm dev` wyłączony, żeby nie mieszał w HMR.
- **P5. Ikona:** własny prosty znak (litera „S” albo talerz na tle kratki z theme'u „Zeszyt w kratkę”), źródło SVG w repo, a PNG 192/512, maskable 512 i apple-touch 180 generowane skryptem przez `sharp` (już jest w workspace). Bez niczego z Respo.
- **P6. Admin bez PWA**, tylko HTTPS przez to samo proxy (P1).
- **P7. Nowy ADR 009 „PWA i HTTPS”**, a w ADR 002 punkt „Reverse proxy i HTTPS” przeniesiony do decyzji z odnośnikiem.

## Plan

- [x] 1. **Wybór ikony** (pytanie 3): wybrany wariant A (2026-12-09).
- [x] 2. **Ikony + manifest** (2026-12-09). Zrobione: źródło `apps/web/src/app/icon.svg` (też favicon SVG z konwencji Next), skrypt `pnpm pwa:icons` (`scripts/pwa-icons.mts`, `sharp` jako devDependency roota) generuje `public/icons/icon-192.png`, `icon-512.png` (cele „any” i „maskable” z tego samego pliku), `app/apple-icon.png` (180, RGB) i `app/favicon.ico` (16/32/48, PNG w RGBA; zamiast domyślnej ikony Next). `app/manifest.ts` (`id`, `lang: "pl"`, `display: "standalone"`, kolory `THEME_COLOR`), `appleWebApp` w `layout.tsx`. Sprawdzone: `next dev` na porcie 7420 (7410 zajmuje kontener Docker ze starą wersją): `/manifest.webmanifest`, ikony i `/favicon.ico` → 200; w `<head>` są `manifest`, `theme-color`, `mobile-web-app-capable`, `apple-mobile-web-app-title`, trzy linki ikon; Chromium (CDP `Page.getAppManifest`, `getInstallabilityErrors`) bez błędów manifestu i instalacji. Wyłapane: PNG w ICO bez kanału alfa → Next zwracał 500 na każdej stronie, poprawione (`ensureAlpha`). `pnpm lint` i `pnpm typecheck` przechodzą. Skrypt `scripts/*.mts` nie jest objęty lintem ani typecheckiem (jak `dev-origins.ts`). Admin ma nadal domyślny favicon Next (poza zakresem).
- [x] 3. **Service worker i strona offline** (2026-12-09). Zrobione: ręczny `apps/web/public/sw.js` (cache `sano-web-<wersja>`; przy instalacji zapisuje `/offline`, wszystkie `/_next/static/…` z jej HTML, fonty z jej CSS i ikony; nawigacje z sieci, a przy odrzuconym fetchu `/offline` pod tym samym adresem; `/_next/static` i `/icons` z cache, jeśli są; `skipWaiting`, `clients.claim`, usuwanie starych `sano-web-*`). Rejestracja `features/pwa/service-worker-registration.tsx` w `layout.tsx` (`/sw.js?v=APP_VERSION`, `updateViaCache: "none"`, tylko produkcja; w dev wyrejestrowuje SW po buildzie produkcyjnym na tym samym adresie). Strona `app/offline/page.tsx` (statyczna ○, „Spróbuj ponownie” = `location.reload()` w `features/pwa/retry-button.tsx`). `Cache-Control: no-cache` dla `/sw.js` w `next.config.ts`. Dodatkowo (prośba użytkownika): ikona admina `apps/admin/src/app/icon.svg` (mniejsze „S” + czerwony podpis „admin”) i jej `favicon.ico` z tego samego `pnpm pwa:icons`. Sprawdzone: `next build` + `next start` na 7420, Playwright (`/tmp/claude-1000/s/007771762116/scratchpad/sw-check.mjs`) 13/13: SW `activated` i kontroluje stronę, jeden cache z wersją, w cache `/offline`, CSS, 16 plików w tym fonty `.woff2`, ikony; offline twarda nawigacja na `/profil` → strona offline z tym samym adresem, z theme i fontami; „Spróbuj ponownie” bez sieci → nadal offline; nawigacja kliencka offline (zakładka Dzień) → strona offline; po powrocie sieci „Spróbuj ponownie” → przepis z sieci; bez błędów konsoli. `sw-dev-check.mjs` z trwałym profilem: po produkcji 1 rejestracja, po `next dev` na tym samym adresie 0. Admin dev (7421): `/favicon.ico` i `/icon.svg` → 200. `pnpm lint`, `pnpm typecheck`, `prettier --check` przechodzą. Ograniczenia (do ADR 009): bez podbicia wersji (ten sam `?v=`) strona offline nie odświeża się po nowym buildzie, ale jest spójna (jej pliki są w cache); Server Actions bez sieci (np. Zjedzony) działają jak dotąd, SW ich nie obsługuje.
- [x] 4. **Docker** (2026-12-09). `pnpm docker:up` (web i admin 0.1.0) przebudował i podmienił kontenery bez zmian w `Dockerfile`: `public/` (sw.js, ikony) trafia do obrazu przez istniejące `COPY …/public`. Sprawdzone curlem na 7410: `/sw.js` 200 `application/javascript` + `Cache-Control: no-cache`; `/manifest.webmanifest` 200 `application/manifest+json`; `/offline`, ikony, `/favicon.ico`, `/apple-icon.png`, `/icon.svg` → 200; admin 7411 `/favicon.ico`, `/icon.svg` → 200. `/offline` ma `s-maxage=31536000` (tylko cache pośredniczące; SW pobiera ją z `no-store`). Playwright `sw-check.mjs` na kontenerze 13/13, `manifest-check.mjs` bez błędów manifestu i instalacji.
- [x] 5. **HTTPS (P1)** (2026-12-09). `scripts/https-serve.sh` (`pnpm https:serve`, `pnpm https:serve off` wyłącza tylko te dwa wpisy): `tailscale serve --bg` 443 → 127.0.0.1:7410 (web), 8443 → 127.0.0.1:7411 (admin), tylko tailnet. Wymagało od użytkownika: `sudo tailscale set --operator=$USER` i włączenia HTTPS Certificates w panelu Tailscale (wcześniej `tailscale cert` → „Access denied”, a `serve` wisiał bez komunikatu). Sprawdzone: certyfikat Let's Encrypt (YE2) dla `mglowania-laptop.tail63e25f.ts.net`, ważny do 2027-03-09, `ssl_verify=0`; pierwsze żądanie 28 s (wystawianie certyfikatu), kolejne ~25 ms; `/`, `/sw.js`, manifest, admin `:8443/` → 200. Playwright (`/tmp/claude-1000/s/007771762116/scratchpad/https-check.mjs`) 5/5: SW zarejestrowany po HTTPS, Chromium bez błędów instalacji, Server Action web (wybór profilu → redirect na `/`, ciasteczko, plan dnia) i admin (zapis ustawień bez zmian → „Zapisano ustawienia.”) działają za proxy bez `serverActions.allowedOrigins`, bez błędów konsoli. Uwagi: ciasteczka profilu nie mają `Secure` (zostawione, bo HTTP w LAN na 7410/7411 nadal działa); po HTTP z LAN aplikacja działa, ale bez SW (wymaga HTTPS poza localhost).
- [x] 6. **Weryfikacja na telefonie** (2026-12-09): użytkownik potwierdził, że działa na telefonie. Lighthouse pominięty (Chromium CDP bez błędów instalacji, krok 2, 4, 5). Plan: Android Chrome „Zainstaluj aplikację”, iOS Safari „Do ekranu początkowego”, start bez paska przeglądarki, tryb samolotowy → strona offline. Lighthouse (sekcja PWA/installability) na desktopie.
- [x] 7. **Dokumentacja i wersja** — dokumentacja zrobiona 2026-12-09: ADR 009 (`docs/decisions/009-pwa-https.md`), ADR 002 (HTTPS ustalone, punkty z „Do ustalenia” usunięte), ADR 001 (dopisek: ręczny SW), `docs/architecture.md` (przegląd, tabela modułów, Route Handlers, Wdrożenie), `apps/web/CLAUDE.md` (punkt PWA), `CLAUDE.md` (Stack + komendy `https:serve`, `pwa:icons`), changesety `dry-hoops-run.md` (web minor) i `twelve-dots-stop.md` (admin patch), lekcja o podglądzie obrazków w `tasks/lessons.md`. Review (subagent `reviewer`) i poprawki według rekomendacji zaakceptowanej przez użytkownika, 2026-12-09:
  - B1 fonty z CSS: SW czyta `url(…)` z CSS względem pliku CSS (Turbopack zapisuje `../media/…`); wcześniej pętla nic nie znajdowała, a fonty były w cache tylko dzięki preloadowi w HTML. B2: HTML `/offline` trafia do cache na końcu, po swoich plikach.
  - R1: `sharp` z roota do devDependencies `apps/web` (`0.35.6`), skrypt przeniesiony do `apps/web/scripts/pwa-icons.mts` (teraz objęty typecheckiem web), `pnpm pwa:icons` w roocie woła filtr web. Samo przeniesienie zmieniało wariant `next` dla `packages/ui` (bez `@types/node`); `@types/node` ^20 w devDependencies ui daje jeden wariant `next` w lockfile (sprawdzone `readlink -f` dla web, admin, ui; diff lockfile 7 linii).
  - R2: nawigacja z limitem 10 s do nagłówków (timer kasowany po nagłówkach, bo strony są strumieniowane) oraz 502/503/504 → strona offline; tekst strony offline wspomina wyłączony serwer. R3: `APP_BUILD_ID` z `next.config.ts` (czas builda base36 w `process.env.SANO_BUILD_ID`, dziedziczony przez procesy robocze), `?v=<wersja>-<build>`. R4: ACL dla `:8443` opisany w ADR 009 i w skrypcie. R5: `https-serve.sh` bierze porty z `docker compose port`, `off` z `|| true`, pusty host MagicDNS kończy się komunikatem.
  - Styl: komentarze i `Promise.all` w skrypcie ikon, ADR 001, ADR 009 pkt 1/3/4 i konsekwencje, wiersz admina w `docs/architecture.md`, sekcja „Pliki”. Pominięte (decyzja): `navigationPreload`.
  - Sprawdzone: `pnpm lint`, `pnpm typecheck`, `format:check`; ikony po przeniesieniu skryptu identyczne (md5); `pnpm docker:up`; `sw-check.mjs` 14/14 (cache `sano-web-0.1.0-mxg5q0qr`, wszystkie 5 fontów z CSS w cache); `https-check.mjs` 5/5; `proxy-down-check.mjs`: zatrzymany kontener web → curl 502, a strona z SW → „Brak połączenia” po 167 ms, po `start` 200. Limit 10 s nie był testowany w praktyce (wymagałby zawieszonego serwera).
    Commit `1fbc151`. `/opisy` (business-analyst, potem functional-analyst) zaktualizowały `docs/learning/`: decyzja 14, UC-W12, pytania techniczne 39–46, ćwiczenia 22–25, otwarte pytania 12–16; „Stan na” = 1fbc151. Otwarte dla użytkownika: ACL Tailscale dla `:8443` (pytanie 12).

## Pliki

(stan po review 2026-12-09)

- `apps/web/next.config.ts` (nagłówek `/sw.js`, `APP_BUILD_ID`), `apps/web/package.json` (`sharp` devDependency, skrypt `pwa:icons`), `package.json` (skrypty `pwa:icons`, `https:serve`), `packages/ui/package.json` (`@types/node` ^20: jeden wariant `next` w lockfile), `pnpm-lock.yaml`
- `apps/web/src/app/manifest.ts`, `apps/web/public/sw.js`, `apps/web/src/app/offline/page.tsx`
- `apps/web/src/app/layout.tsx` (`appleWebApp`, `<ServiceWorkerRegistration />`), `apps/web/src/features/pwa/` (`service-worker-registration.tsx`, `retry-button.tsx`)
- Ikony: źródła `apps/web/src/app/icon.svg`, `apps/admin/src/app/icon.svg`; generator `apps/web/scripts/pwa-icons.mts`; wynik `apps/web/public/icons/*`, `apps/web/src/app/{apple-icon.png,favicon.ico}`, `apps/admin/src/app/favicon.ico`
- `scripts/https-serve.sh`, `docs/decisions/009-pwa-https.md`, ADR 001 i 002, `docs/architecture.md`, `apps/web/CLAUDE.md`, `CLAUDE.md`
- `.changeset/dry-hoops-run.md` (web minor), `.changeset/twelve-dots-stop.md` (admin patch)

## Ryzyka

- Ręczny SW nie ma manifestu precache z builda: stronę offline zapisujemy w cache przy instalacji, a jej chunki `/_next/static` cache-first w trakcie. Trzeba sprawdzić w kroku 3, że `/offline` renderuje się bez sieci, także zaraz po pierwszej instalacji.
- `public/sw.js` nie przechodzi przez TypeScript ani bundler: trzymać go krótkim, z komentarzem, i sprawdzić ESLintem (globalne `self` w konfiguracji).
- Prerender `/offline` przy `cacheComponents`: strona musi być w pełni statyczna (bez `connection()`). `TabBar` w layoucie czyta ścieżkę, więc trzeba sprawdzić, czy fallback jest w precache jako gotowy HTML.
- Server Actions za proxy: Next porównuje `Origin` z `Host`/`x-forwarded-host`. `tailscale serve` ustawia `X-Forwarded-*`, ale trzeba to sprawdzić krokiem 5, a w razie potrzeby `experimental.serverActions.allowedOrigins`.
- Stary SW po zmianie strategii: przy błędnej wersji telefon trzyma zepsuty cache. P2 nie cachuje HTML, a `skipWaiting` szybko podmienia SW, więc ryzyko jest małe. W ADR opisać „wyłącznik” (SW, który się wyrejestrowuje).
- iOS: brak `beforeinstallprompt`, instalacja tylko z menu Udostępnij. Ikona apple-touch musi być PNG bez przezroczystości.
- `next dev` bez SW: krok 3 trzeba weryfikować na `next start`, a dev zatrzymywać po PID-zie (lekcja z `pgrep -f`).

## Weryfikacja

Na każdym kroku `pnpm lint` i `pnpm typecheck`. Działanie sprawdza Playwright na `next start` (manifest, rejestracja SW, offline przez `setOffline`, aktualny plan po powrocie sieci), potem Docker (`pnpm docker:up`, `curl`), potem `curl` po HTTPS i Server Action za proxy. Na koniec ręczny test instalacji na telefonie (użytkownik) i Lighthouse.

## Pytania (odpowiedzi 2026-12-09 w „Odpowiedzi użytkownika” wyżej)

1. **VPN i HTTPS:** czy VPN na serwerze to Tailscale (tak jak na tym laptopie)? Jeśli tak, `tailscale serve` (P1). Jeśli to inny VPN (WireGuard, OpenVPN), zostaje Caddy z wewnętrznym CA i instalacja certyfikatu na każdym telefonie. Gdzie stoi serwer: na tym laptopie czy na osobnej maszynie?
2. **Admin:** też po HTTPS przez proxy (P6, port 8443), czy zostaje na samym `http://…:7411` w LAN?
3. **Ikona:** masz logo lub pomysł na znak? Jeśli nie, zaproponuję 2–3 warianty SVG (monogram „S” na kratce, talerz) do wyboru przed krokiem 2.
4. **Plan B dla Serwista:** jeśli `@serwist/turbopack` nie zadziała z Next 16.4, czy wolisz ręczny `sw.js` (~40 linii, bez biblioteki), czy przejście na build webpackiem (`next build --webpack`) z `@serwist/next`? Rekomenduję ręczny `sw.js`, bo przy P2 SW robi niewiele.
5. **Zakres SW (P2):** zgoda, że bez sieci jest tylko strona „Brak połączenia”, a ostatnio oglądany plan się nie pokazuje? Pokazanie ostatniego planu to już początek trybu offline (osobne zadanie).

---

# Zakończone: Sheriff pilnuje granic modułów (2026-12-04, commity 8e08dc1, dab8dd5; bez /review, decyzja użytkownika)

Zdjęcia potrawy były wstrzymane po kroku 2 na czas tego zadania; wznowione 2026-12-04.

## Cel

Granice architektury mają być sprawdzane przez `pnpm lint`, nie tylko opisane w CLAUDE.md. Chodzi o kierunek zależności apps → core → domain, warstwy w `packages/core` (application nie importuje infrastructure ani composition, a presentation importuje tylko formatery do komunikatów), konteksty domeny i fasady aplikacji (ADR 004).

## Stan dziś (sprawdzone 2026-12-04)

- ESLint (flat config, ESLint 9) mają tylko `apps/web`, `apps/admin` i `packages/ui`. Granice aplikacji pilnuje ręczne `no-restricted-imports` + `no-restricted-syntax` (web nie importuje `@sano/core/admin` ani `@sano/db`; admin odwrotnie).
- `packages/core` i `packages/domain` nie mają lintu. Warstwy core (`application`, `infrastructure`, `composition`, `presentation`) i konteksty domeny (`catalog`, `recipes`, `meal-planning`, `settings`, `shared`) to tylko konwencja.
- Sheriff: projekt przeniesiony do `sheriff-arch`; pakiety `@sheriff-arch/sheriff-core` i `@sheriff-arch/eslint-plugin-sheriff` 0.21.1 (stare `@softarc/*` nieaktualne), ESLint 8–10, flat config przez `sheriff.configs.all`. Projekt wyznacza `entryFile` albo `entryPoints` w `sheriff.config.ts`; moduły przez tagi (`modules`, placeholdery `<context>`), reguły `depRules`, CLI `sheriff verify` / `list` / `export`. Dokumentacja **nie mówi**, jak traktuje importy pakietów workspace (`@sano/core/web` → symlink w `node_modules`): jako wewnętrzne czy zewnętrzne.

## Propozycje

- S1. **Sheriff wewnątrz pakietów, gdzie granice to katalogi:**
  - `packages/core`: tagi `layer:application`, `layer:infrastructure`, `layer:composition`, `layer:presentation`, a w application `context:<kontekst>`. Reguły: application → domain i presentation (tylko komunikaty); infrastructure → application (porty) i presentation (nazwy plików zdjęć); composition → wszystko; presentation → nic z core. Konteksty application tylko do siebie i do wspólnych plików (`errors.ts`, `form-input.ts`, `repositories.ts`).
  - `packages/domain`: tagi `context:<kontekst>`, `shared`; kontekst → `shared` i jawnie dozwolone konteksty. Dziś np. `meal-planning` czyta przepisy; dokładną mapę zrobię z `sheriff export` i pokażę przed włączeniem.
  - `enableBarrelLess: true`, bo w pakietach nie ma `index.ts` w każdym katalogu i nie chcemy ich dopisywać tylko dla narzędzia.
- S2. **Granice między pakietami (apps → fasada core, zakaz `@sano/db` w aplikacjach) zależą od próby w kroku 1.** Jeśli Sheriff widzi importy `@sano/*` jako wewnętrzne (np. przez `paths` w tsconfig), przenosimy tam reguły i usuwamy ręczne `no-restricted-imports`. Jeśli nie, zostaje obecne `no-restricted-imports` w aplikacjach i dodajemy podobną regułę w `packages/core` (zakaz `@sano/core/*` w samym core). Rekomendacja: nie dodawać `paths` tylko dla Sheriffa, bo zmieniają rozwiązywanie importów w Next i tsc.
- S3. **Lint w `packages/core` i `packages/domain`:** nowe `eslint.config.mjs` (typescript-eslint + Sheriff), skrypt `lint`, więc `pnpm lint` z roota obejmuje oba pakiety. Wszystkie znalezione dziś naruszenia naprawiamy albo świadomie dopisujemy do reguł (bez wyłączeń w kodzie).

## Plan

- [x] 1. **Próba (bez zmian w repo, kopia w scratchpadzie):** Sheriff na `packages/core` z prostym podziałem na warstwy, `sheriff list` i `verify`; sprawdzić, jak widzi `@sano/domain` i `@sano/core/*`, i czy łapie celowe naruszenie (application → infrastructure). Wynik decyduje o S2. Weryfikacja: wyjście `list`/`verify` z naruszeniem i bez.
      Zrobione (2026-12-04): kopia `packages/core` + `packages/domain` z symlinkami jak w pnpm w `scratchpad (usunięty): sheriff-spike` (`@sheriff-arch/sheriff-core` 0.21.1, `npx sheriff list|verify|export <entry>`). Wyniki: - **Wewnątrz pakietu działa:** tagi przez `packages/core/src/<layer>` i `enableBarrelLess: true`; celowe application → infrastructure i presentation → application zgłoszone jako „Dependency Rule Violations”. - **Importów pakietów workspace nie rozwiązuje wcale:** `@sano/domain`, `@sano/core`, `@sano/core/web` trafiają do `unresolvedImports` (ani wewnętrzne, ani zewnętrzne), z core i z aplikacji, z configu w pakiecie i w korzeniu, przy `moduleResolution: bundler`. Moduły domeny w `sheriff list` były tylko dlatego, że pasowały do wzorca katalogów, a nie z importów. - Korzeń projektu = katalog z najbliższym `tsconfig.json` przy pliku wejściowym, więc config na pakiet.
      **Decyzja S2:** Sheriff tylko wewnątrz pakietów (`packages/core` warstwy i konteksty, `packages/domain` konteksty). Granice między pakietami zostają przy `no-restricted-imports` (aplikacje bez zmian), a dodajemy je w core (zakaz `@sano/core*` w samym core) i w domain (zakaz `@sano/*`, `@prisma/*`, `next`, `react`). Kierunek apps → core → domain dodatkowo pilnuje pnpm: pakiet nie zaimportuje zależności, której nie ma w swoim `package.json`. Krok 4 (aplikacje) odpada poza sprawdzeniem, że obecne reguły działają.
- [x] 2. **`packages/domain`:** zależności, `eslint.config.mjs`, `sheriff.config.ts`, skrypt `lint`; mapa zależności kontekstów z `sheriff export`, reguły pokazane do akceptacji. Weryfikacja: `pnpm --filter @sano/domain lint` czysty, celowe naruszenie (np. `shared` → `recipes`) zgłoszone.
      Zrobione (2026-12-04): **`sheriff.config.ts` w korzeniu repo**, nie w pakiecie: Sheriff szuka configu w katalogu ostatniego tsconfig w łańcuchu `extends` (`tsconfig.base.json`), sprawdzone w źródle `get-ts-config-context.js` (config w pakiecie dawał „Default settings applied” i brak reguł). Jeden config na wszystkie pakiety: `entryPoints` (na razie `domain`), `enableBarrelLess: true`, tagi `packages/domain/src/<context>` → `domain:<context>`, reguły zgodne z mapą zależności (sprawdzona grepem: catalog → shared; recipes → catalog, shared; meal-planning → recipes, catalog, shared; settings → shared; shared → nic), `root`/`noTag` (wejście `src/index.ts`) → wszystkie konteksty. `@sheriff-arch/sheriff-core` 0.21.1 w devDependencies roota (CLI: `pnpm exec sheriff verify domain`). `packages/domain`: `eslint.config.mjs` (typescript-eslint recommended + `sheriff.configs.all` + `no-restricted-imports` dla `@sano/*`, `@prisma/*`, `next`, `react`, `react-dom` + zakaz dynamicznego `import()`), skrypt `lint`, devDependencies `eslint` ^9, `typescript-eslint` ^8.74, `@sheriff-arch/eslint-plugin-sheriff` 0.21.1. Dotychczasowy kod domeny bez zgłoszeń. Sprawdzone celowymi naruszeniami (pliki tymczasowe, usunięte): shared → recipes, settings → catalog, catalog → meal-planning, dynamiczny `import()` shared → catalog (Sheriff `dependency-rule`), `@sano/core/web`, `@prisma/client`, `next/link` (`no-restricted-imports`) — 8/8 zgłoszonych w ESLint, 4 w `sheriff verify`. Po usunięciu: `pnpm lint` (domain w `pnpm -r lint`), `pnpm typecheck`, prettier, `sheriff verify domain` czyste.
- [x] 3. **`packages/core`:** to samo dla warstw i kontekstów (S1), naprawa naruszeń. Weryfikacja: lint czysty, celowe naruszenia zgłoszone (application → infrastructure, application → presentation poza formaterami, presentation → application).
      Zrobione (2026-12-04): mapa importów core (skrypt w Pythonie) zgodna z zasadami, bez naprawiania kodu. `sheriff.config.ts`: `entryPoints` dla `core-web`, `core-admin`, `core-format`, `core-preview`, `core-index`; tagi `core-app:shared` (pliki wprost w `application/`: `errors.ts`, `form-input.ts`, `repositories.ts`), `core-app:<context>`, `core:infrastructure`, `core:composition`, `core:presentation`; reguły kontekstów wspólne dla domeny i core (`contextRules(prefix)`): shared ← catalog ← recipes ← meal-planning, settings → shared; use case'y → `core:presentation`; infrastructure → tylko `core-app:shared`; composition → wszystko w core; presentation → nic; wejścia pakietu (`root`/`noTag`) → wszystko poza infrastructure. `packages/core/eslint.config.mjs`: typescript-eslint recommended + Sheriff + `no-restricted-imports`: `@sano/core*` w core, `next`/`react`, `@sano/db` poza infrastructure i composition, w application z presentation tylko `presentation/format`, w presentation, `format.ts` i `preview.ts` zakaz `server-only` i `node:*`; zakaz dynamicznego `import()`. Skrypt `lint`, devDependencies jak w domain. Sprawdzone 12 celowymi naruszeniami (12/12 zgłoszonych): application → infrastructure, catalog → recipes, application/shared → recipes, infrastructure → use case, presentation → application, wejście → infrastructure (Sheriff); application → `presentation/recipe-image`, `@sano/db`, `@sano/core/format`, composition → `next/link`, presentation → `node:fs`, dynamiczny `import()`. Po usunięciu: `pnpm lint` (domain, ui, core, admin, web), `pnpm typecheck`, prettier, `sheriff verify` dla 6 wejść — czyste.
      **Na krok 4 zdjęć:** port `RecipeImageStorage` położyć w `application/` (tag `core-app:shared`, jak `repositories.ts`), żeby infrastructure mogło go implementować; implementacja nazw plików potrzebuje `core:infrastructure` → `core:presentation` w `sheriff.config.ts` (dopisać z komentarzem).
- [x] 4. **Aplikacje (S2: zostaje `no-restricted-imports`, bez Sheriffa):** tylko sprawdzenie obecnych reguł. Weryfikacja: celowy import `@sano/core/admin` w web i `@sano/db` w admin zgłoszony.
      Zrobione (2026-12-04): obecne reguły bez zmian. Celowe naruszenia w plikach tymczasowych (usunięte): web — `@sano/core/admin`, `@sano/db`, ścieżka `packages/core/src/web`, dynamiczny `import("@sano/core/admin")` (4/4); admin — `@sano/core/web`, `@sano/db`, dynamiczny `import("@sano/db")` (3/3).
- [x] 5. **Dokumentacja:** `packages/core/CLAUDE.md`, `packages/domain/CLAUDE.md` („granice pilnuje Sheriff, reguły w `sheriff.config.ts`”), `docs/conventions.md`, krótki ADR 007 (dlaczego Sheriff i co pilnuje), wpis w `tasks/lessons.md` przeniesiony do reguły narzędzia. Changeset: brak (zmiana niewidoczna dla użytkownika aplikacji). Potem `/review`, commit, `/opisy` (`przekrojowe/` o architekturze, jeśli tam jest).
      Zrobione dokumentacja (2026-12-04): `docs/decisions/007-module-boundaries-sheriff.md` (decyzja, config w korzeniu i dlaczego, granice między pakietami przez `no-restricted-imports`, alternatywy), odsyłacz w ADR 004 pkt 6, `CLAUDE.md` (Zasady), `docs/conventions.md` (Styl kodu), `packages/core/CLAUDE.md`, `packages/domain/CLAUDE.md`. Bez changesetu (zmiana niewidoczna dla użytkownika aplikacji). Lint, `format:check` czyste. **Zostało:** `/review`, poprawki, commit (na prośbę), `/opisy`.

Uwaga: numer ADR 007 był planowany dla zdjęć; zdjęcia dostaną 008.

## Pliki

- `packages/domain/{package.json,eslint.config.mjs,sheriff.config.ts}`, `packages/core/{package.json,eslint.config.mjs,sheriff.config.ts}`
- ewentualnie `apps/*/eslint.config.mjs`, `apps/*/sheriff.config.ts` (S2)
- kod core/domain, jeśli Sheriff znajdzie naruszenia
- `pnpm-lock.yaml`, `packages/*/CLAUDE.md`, `docs/conventions.md`, `docs/decisions/007-module-boundaries.md`, `tasks/todo.md`

## Ryzyka

- **Workspace packages:** jeśli Sheriff ignoruje `@sano/*`, nie zastąpi reguł między pakietami (stąd próba w kroku 1 i S2).
- **Młode narzędzie (0.x, zmiana nazwy pakietów w 0.21):** API konfiguracji może się zmienić; przypinamy wersję.
- **Lint core/domain bez reguł Next:** potrzebny `typescript-eslint` jako nowa zależność dev; nowe reguły mogą zgłosić dotychczasowy kod (naprawiamy w tym zadaniu).
- **Czas lintu:** Sheriff buduje graf importów od pliku wejściowego; przy tej wielkości repo pomijalne.

## Weryfikacja

`pnpm lint` z roota czysty; dla każdej reguły celowe naruszenie w pliku tymczasowym zgłoszone i usunięte; `pnpm typecheck`, `pnpm format:check`; `sheriff list` pokazuje oczekiwane tagi.

## Pytania

1. Zakres: warstwy core + konteksty domeny (S1), a granice aplikacji według wyniku próby (S2). Pasuje, czy chcesz też modułów wewnątrz aplikacji (`features/*` w web i admin)?
2. Konteksty domeny: mają się importować tylko przez jawnie dozwolone pary (rekomendacja, mapa z kroku 2 do akceptacji) czy wystarczy „wszystko → `shared`”, bez ograniczeń między kontekstami?

---

# Zakończone: przepisanie `docs/learning/` według kontekstów (2026-12-04, commit cf16fbd)

## Cel

Materiał do nauki przed rozmową, który czyta się po kawałku: jeden temat (kontekst domeny) w jednym pliku, opis aktualnego stanu bez historii zmian. Dziś to dwa pliki (`opis-biznesowy.md` 467 linii, `opis-funkcjonalny.md` 1032 linie), które przy każdym `/opisy` rosną o sekcje „Aktualizacja …” (16 takich sekcji). Te sekcje poprawiają się nawzajem („od 0b4fded to już nieaktualne”), a ta sama reguła jest opisana w 2–3 miejscach. Po zmianie: indeks, pliki kontekstów (katalog, przepisy, planowanie, ustawienia), pliki przekrojowe i plik „na rozmowę”; agenci i `/opisy` aktualizują właściwy plik w miejscu, bez dopisywania historii. Bez zmian w kodzie aplikacji.

## Stan dziś

- Biznesowy: 13 sekcji z instrukcji agenta + 6 sekcji „Co się zmieniło / Aktualizacja”. Funkcjonalny: 14 sekcji, przypadki użycia UC-W1…W10, UC-A1…A12, UC-D1, diagramy Mermaid (mapa, stany, ER, sekwencja) + 6 sekcji aktualizacji.
- Konteksty w kodzie: `catalog` (produkty, miary), `recipes` (przepisy, grupy, porcje, zamienniki), `meal-planning` (profile, szablon, plan dnia, tydzień, stany posiłku), `settings` (progi kcal) — w `packages/domain/src` i `packages/core/src/application`.
- Odwołania do plików: `CLAUDE.md` (Workflow pkt 9), `.claude/commands/opisy.md`, `.claude/agents/business-analyst.md`, `.claude/agents/functional-analyst.md`, `tasks/lessons.md`, historia w `tasks/todo.md` (zostaje bez zmian).

## Propozycja struktury (do akceptacji, pytanie 1)

```
docs/learning/
  README.md                 indeks: co czytać w jakiej kolejności, „Stan na”, Sano w 30 s
  przeglad.md               mapa systemu, aktorzy, mapa ekranów, wdrożenie, wymagania niefunkcjonalne,
                            przepływ żądania (sequenceDiagram), model danych (erDiagram całości)
  konteksty/
    katalog.md              produkty i miary: po co (biznes), reguły, UC-A1…A5, cykl życia produktu, walidacje
    przepisy.md             przepisy, grupy, zamienniki, przeliczanie porcji: UC-A6…A10, UC-W9, cykl życia, algorytm z przykładem
    planowanie.md           profil, szablon, tydzień, plan dnia, stany posiłku: UC-W1…W10, ostrzeżenia, podsumowanie dnia
    ustawienia.md           progi ostrzeżeń kcal, UC-A11 (krótki)
  przekrojowe/
    interfejs.md            theme „Zeszyt w kratkę”, Select/MultiSelect/Combobox, UC-A12, mobile-first
    wydania.md              wersjonowanie (ADR 006), UC-D1
  decyzje.md                decyzje produktowe i kompromisy (decyzja, alternatywa, dlaczego, koszt), odsyłacze do ADR
  slownik.md                pojęcia biznesowe
  rozmowa.md                wersja 2-min, historie STAR, pytania rekrutera (biznes + technika), ćwiczenia
  otwarte-pytania.md        rozbieżności dokumentacja–kod, otwarte pytania, kierunki rozwoju
```

Każdy plik kontekstu ma stały układ: **Po co** (biznes) → **Reguły** (co + dlaczego + źródło) → **Przypadki użycia** (format bez zmian) → **Stany** → **Walidacje** → **Gdzie w kodzie** → **Na rozmowie** (2–3 zdania do powiedzenia). Fakty z sekcji „Aktualizacja” trafiają do treści, która opisuje stan obecny; historia zostaje w git i w `CHANGELOG.md` aplikacji.

## Plan

- [x] 1. **Mapa przeniesień** (bez zmian w plikach `docs/`): tabela w tym pliku „stara sekcja / UC → nowy plik”, z listą duplikatów do scalenia i sprzeczności między sekcjami aktualizacji a treścią (rozstrzygane według kodu). Weryfikacja: każda sekcja i każdy UC z obu plików ma wiersz (skrypt w scratchpadzie porównuje nagłówki i identyfikatory UC z tabelą).
      Zrobione (2026-12-04): mapa w sekcji „Mapa przeniesień” niżej. Skrypt `check-learning-map.mjs` (scratchpad) zapisuje spis starych plików (`learning-inventory.json`: nagłówki, UC, liczba pytań, historii STAR, ćwiczeń, diagramów) i sprawdza, że każdy klucz B*/F*/UC-* ma wiersz w mapie.
- [x] 2. **Szkielet i przegląd**: `README.md`, `przeglad.md`, `slownik.md`, `decyzje.md`. Weryfikacja: diagramy Mermaid renderują się (podgląd w VS Code / `mmdc` w scratchpadzie), linki względne działają (skrypt sprawdzający linki).
      Zrobione (2026-12-04): `README.md` (Stan na 21da2d1, Sano w 30 s, tabela plików z kolejnością czytania, stały układ plików kontekstów, kto aktualizuje), `slownik.md` (20 pojęć z nazwą z kodu i odsyłaczem do kontekstu), `decyzje.md` (11 decyzji, „Czego świadomie nie ma” + usuwanie profilu, 12 „drobnych ustaleń” z F13 bez historii commitów), `przeglad.md` (problem i Respo, wartość, role scalone B3+F2 z typowym dniem, mapa systemu z poprawką S2 i liczbą operacji fasad 12/24, mapa ekranów z kolumną odsyłaczy do UC, liczba UC poprawiona (S3: 10 web, 12 admin, 1 D), model danych + `imageUrl` nieużywany, przepływ żądania, błędy i walidacja (warstwy + `toFormError` jako tabela + współbieżność), wdrożenie scalone B9+F10, wymagania niefunkcjonalne bez wierszy UI/wydań). Sprawdzone: `check-learning-links.mjs` (scratchpad) — 0 złych linków i ścieżek kodu, linki do plików z kroków 3–4 zapowiedziane; `mmdc` niedostępny, więc zamiast renderu: 3 bloki Mermaid w `przeglad.md` identyczne bajt w bajt z blokami starych plików; liczności: decyzje 11/11, słownik 20/20; fasady sprawdzone w `composition/*.ts` i `*-module.ts`; `prettier --check` OK.
- [x] 3. **Konteksty**: `katalog.md`, `przepisy.md`, `planowanie.md`, `ustawienia.md`. Treść przeniesiona i scalona, fakty z aktualizacji wpięte w opis, sprzeczności sprawdzone w kodzie (np. kolejność miar produktu, `Select` w filtrach). Weryfikacja: skrypt z kroku 1 (wszystkie UC obecne dokładnie raz), wyrywkowo 10 twierdzeń sprawdzonych w kodzie (ścieżki plików i nazwy funkcji istnieją: skrypt grepujący ścieżki w backtickach).
      Zrobione (2026-12-04): cztery pliki w `docs/learning/konteksty/` ze stałym układem (Po co → Reguły → Przypadki użycia → Cykl życia → Walidacje → Gdzie w kodzie → Na rozmowie). `katalog.md`: UC-A1…A5, S1 poprawione (miary po nazwie, `sortByName` w `toProduct`), reguła „ostatni zapis wygrywa” dla szkicu, ostrzeżenie kcal produktu z przykładami. `przepisy.md`: UC-W9, UC-A6…A10, algorytm i przykład 3 porcji, zaokrąglenia, ostrzeżenie zamiennika z przykładem, zapis przepisu w bazie (scalone z pyt. tech. 16), „Na rozmowie” z aktualizacji (zalecana liczba porcji, wyszukiwanie produktu). `planowanie.md`: UC-W1…W8, W10 (W8 jako krótka notka o usuniętej funkcji), cykl posiłku, makro dnia z przykładem 1 porcji i `KCAL_GOAL_TOLERANCE`, sekcja „Czas i współbieżność w planie” (scalone pyt. tech. 8, 9, 14). `ustawienia.md`: UC-A11, progi z odsyłaczami do obu ostrzeżeń. Szczegóły `Select`/`Combobox` w UC-A1, A7 skrócone do odsyłacza `przekrojowe/interfejs.md#filtry-list-w-adminie` — **krok 4 musi utworzyć sekcję „Filtry list w adminie”** i przenieść wiersz walidacji pola `required`. Sprawdzone: 21/21 UC (bez A12, D1) dokładnie raz; z 32 wierszy walidacji brak tylko 2 zaplanowanych (`required` → krok 4, „Równoległy zapis” → `przeglad.md`); 3 diagramy identyczne ze starymi; przykłady liczbowe obecne; `check-learning-links.mjs` 0 błędów, nowy `check-learning-anchors.mjs` 18 kotwic, 0 błędów; w kodzie potwierdzone `DEFAULT_APP_SETTINGS` 15/10, `MIN_*_DIFFERENCE = 10`, `MEAL_SERVINGS`, `KCAL_GOAL_TOLERANCE = 0.5`, sortowanie profili i grup po nazwie, miary w formularzu przepisu z `product.measures`; `prettier --check` OK.
- [x] 4. **Przekrojowe i rozmowa**: `przekrojowe/interfejs.md`, `przekrojowe/wydania.md`, `rozmowa.md`, `otwarte-pytania.md`. Weryfikacja: jak w kroku 3; pytania rekrutera i historie STAR wszystkie przeniesione (liczba przed/po).
      Zrobione (2026-12-04): `interfejs.md` (motyw z ADR 003, mobile-first i wejścia `@sano/ui`, tabela trzech list z miejscami użycia, UC-A12, zachowanie `Select`/`MultiSelect`, sekcja „Pole wymagane” z wierszem walidacji, zachowanie `Combobox`, sekcja „Filtry list w adminie” (kotwica z kroku 3), dostępność, S4: ok. 1700 linii). `wydania.md` (reguły wersjonowania, UC-D1, gdzie widać wersję, mapa na kod; wersja `@changesets/cli` usunięta jako zbędny szczegół, stan „0.1.0 + wpisy czekają w `.changeset/`” sprawdzony). `rozmowa.md` (2 min, STAR 1–4, 16 pytań produktowych, tabela „repo nie odpowiada” z metrykami scalonymi z pyt. 6, 29 pytań technicznych w 7 grupach, 15 ćwiczeń w 4 grupach; odpowiedzi skrócone z odsyłaczami tam, gdzie powtarzały konteksty). `otwarte-pytania.md` (rozbieżności: S1 i S2 jako poprawione + nowa: ADR 003 zapowiada `MarginList` dla posiłków, lessons 2026-12-02 to cofnęło; 5 otwartych pytań, pyt. 4 przepisane po S1; kierunki rozwoju + zdjęcie potrawy, Storybook, lint kierunku zależności). Poprawione w trakcie: zdanie „błędy pól mają `role="alert"`” nie zgadzało się z `TextField` (`aria-invalid` + `aria-describedby`), opisane dokładnie; skrypt `meal-state-domain.mts` (był w scratchpadzie, nie w repo) opisany słownie. Sprawdzone: pytania 16/16 i 29/29, ćwiczenia 15/15, STAR 4/4, wszystkie 23 UC dokładnie raz w 12 plikach, 6/6 diagramów identycznych ze starymi, wiersz `required` obecny, 0 sekcji „Aktualizacja/Co się zmieniło”; `check-learning-links.mjs` 12 plików, 0 błędów, brak zapowiedzianych; `check-learning-anchors.mjs` 38 kotwic, 0 błędów; `prettier --check` OK.
- [x] 5. **Agenci i workflow**: `business-analyst.md` i `functional-analyst.md` dostają mapę plików (który kontekst gdzie, który agent właścicielem której sekcji), tryb aktualizacji „popraw opis w miejscu, bez sekcji »Co się zmieniło«”, a »Stan na« w README ustawia `/opisy` po obu agentach; `/opisy` uruchamia agentów tak, żeby nie edytowały tego samego pliku równocześnie (pytanie 2); `CLAUDE.md` pkt 9 i reguła w `tasks/lessons.md` ze ścieżką. Weryfikacja: grep — brak odwołań do `opis-biznesowy.md` / `opis-funkcjonalny.md` poza historią w `tasks/todo.md`; próbne `/opisy` na HEAD kończy się bez zmian treści (albo tylko „Stan na”).
      Zrobione (2026-12-04): `business-analyst.md` i `functional-analyst.md` przepisane: tabela „Twoje sekcje” (biznes: Po co, Reguły, Na rozmowie, `slownik.md`, `decyzje.md`, 30 s, 2 min, STAR, pytania produktowe, kierunki rozwoju; funkcje: UC, cykle, walidacje, Gdzie w kodzie, mapy, model danych, przepływ, NFR, pytania techniczne, ćwiczenia, rozbieżności), tabela „Który plik dotyczy zmiany” (katalog w kodzie → plik), format UC ze stałymi identyfikatorami, zasada „stan obecny bez historii, poprawka w miejscu”, stałe numery decyzji i nagłówki (kotwice), ścieżki źródeł poprawione na `apps/*/src/app`. `/opisy`: agenci po kolei (biznes → funkcje), przekazanie zgłoszonych błędów, „Stan na” ustawia sesja główna, kontrola braku sekcji historii, linków i formatu. `CLAUDE.md`: pkt 9 (po kolei, bez historii) i wpis `docs/learning/README.md` w „Kontekst”. `tasks/lessons.md` bez zmian (reguła wskazuje katalog, nie stare pliki). Pamięć `learning-docs-for-recruitment` zaktualizowana. Próbne `/opisy` (oba agenty w trybie aktualizacji od 21da2d1): oba „bez zmian”, `diff -r` z kopią sprzed uruchomienia — identyczne; functional-analyst potwierdził 12/24 operacje fasad, 23 UC i istnienie ścieżek. Po zgłoszeniach agentów dopisane do instrukcji: wiersze mapy dla `apps/*/src/features/**` i ADR/lessons, co nie jest zmianą aplikacji (`.claude/`, `CLAUDE.md`, `docs/learning/`, plany w todo) z wyjątkiem nowych decyzji użytkownika, „bez zmian” jako prawidłowy wynik (też w `/opisy`), tabela aktorów w całości u functional-analyst, tryb „od zera” pisze cały `README.md`. Grep: stare nazwy plików tylko w historii `tasks/todo.md` i w samym starym pliku; `prettier --check` OK.
- [x] 6. **Usunięcie starych plików**, `pnpm format:check`, humanizer na nowych plikach (styl, bez ozdobników), `/review` (dokumentacja vs kod), poprawki, commit na prośbę.
      Zrobione (2026-12-04): przed usunięciem porównanie cytatów „…” (≥ 12 znaków): z 217 w starych plikach brak 19, żaden nie jest komunikatem z kodu (sekcje historii, nazwy sekcji, inna wielkość liter); stare pliki usunięte z working tree (`git rm`, potem `git reset`, żeby nic nie było w indeksie). Humanizer: 2 poprawki w „Na rozmowie” `interfejs.md`. `/review` (reviewer): 4 błędy, 10 ryzyk, 5 uwag stylu; użytkownik zaakceptował rekomendację (wszystkie poza kotwicami decyzji, pkt 18). Poprawione: ścieżka `packages/domain/src/shared/servings.ts`; rozbieżności w `otwarte-pytania.md` bez historii (została tylko ADR 003 vs lessons); reguła „dowolny dzień, także przeszły” w `planowanie.md`; „Stan na” ustawia tylko `/opisy`, ustalony format `Stan na: RRRR-MM-DD (commit <hash>[, z niezacommitowanymi zmianami])`, tagi usunięte z linii; `wydania.md` mówi, jak sprawdzić wersje, zamiast „dziś 0.1.0”; README: układ sekcji z sekcjami tematycznymi i opcjonalnym „Cyklem życia”; `przeglad.md`: jedna lista „Czego nie może” (kolumna tabeli aktorów, pod typowym dniem odsyłacz — zamiast samych ograniczeń technicznych w tabeli, żeby nie zgubić reguł), szczegóły kontenerów z „Wdrożenia” do nowego wiersza NFR „Wdrożenie (kontenery)”, ciasteczka do „Bezpieczeństwa”; słownik: nazwy z kodu przy 4 pojęciach + „Słownik miar”, „Ostrzeżenie kcal”, „Wersja aplikacji” (23 pojęcia); „B / T / W” zamienione na pełne nazwy; „Na rozmowie” w `przepisy.md` bez „zastąpiła”. Instrukcje agentów: functional-analyst ma wszystkie sekcje poza Po co / Reguły / Na rozmowie (w tym tematyczne), business-analyst cały README poza „Stan na”; functional może poprawić źródło w nawiasie reguły; nowe wiersze mapy (`infrastructure/prisma/**`, `format.ts`, `preview.ts`, `seed.ts`, Dockerfile/compose → „Wdrożenie” / NFR); wyjątek decyzji tylko „widać w `git diff <hash>`”; reguła czytania hasha; w „Na rozmowie”, STAR i ćwiczeniach wolno opisać poprzednie rozwiązanie. `/opisy`: plan awaryjny bez SendMessage, bez ponownego functional-analyst, dokładny format „Stan na”. Todo: mapa UC-W8 i pyt. 18, `lessons.md` bez zmian. Sprawdzone: `check-learning-links.mjs` 0 błędów, `check-learning-anchors.mjs` 41 kotwic, 0 błędów, `prettier --check` (docs/learning, .claude, CLAUDE.md, todo) OK. Zostało: commit na prośbę użytkownika.

## Mapa przeniesień (krok 1)

B = `opis-biznesowy.md`, F = `opis-funkcjonalny.md`. „Scalić z” = treść się powtarza, zostaje jedna wersja, druga odsyła.

| Stare                                        | Nowy plik                               | Uwagi                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B0 nagłówek, wstęp                           | `README.md`                             | „Stan na” tylko tu                                                                                                                                                                                                                                                                                                                                                                      |
| B1 Sano w 30 sekund                          | `README.md`                             |                                                                                                                                                                                                                                                                                                                                                                                         |
| B2 Problem i kontekst (Respo)                | `przeglad.md`                           |                                                                                                                                                                                                                                                                                                                                                                                         |
| B3 Użytkownicy i role                        | `przeglad.md` (Aktorzy)                 | scalić z F2: jedna tabela ról + „typowy dzień” obu ról; listy „czego nie może” zostają w przeglądzie, reguły szczegółowe odsyłają do kontekstów                                                                                                                                                                                                                                         |
| B4 Propozycja wartości                       | `przeglad.md`                           |                                                                                                                                                                                                                                                                                                                                                                                         |
| B5 Zakres MVP: co jest                       | `przeglad.md` (Mapa ekranów)            | scalić z F3: lista „co jest” wynika z mapy ekranów, nie powtarzać                                                                                                                                                                                                                                                                                                                       |
| B5 Zakres MVP: czego świadomie nie ma        | `decyzje.md`                            | sekcja „Czego świadomie nie ma”                                                                                                                                                                                                                                                                                                                                                         |
| B6 Słownik pojęć                             | `slownik.md`                            |                                                                                                                                                                                                                                                                                                                                                                                         |
| B7 Reguły: katalog produktów                 | `konteksty/katalog.md` (Reguły)         | obok walidacji z F7 (reguła = co + dlaczego, walidacja = komunikat + miejsce w kodzie)                                                                                                                                                                                                                                                                                                  |
| B7 Reguły: przepisy                          | `konteksty/przepisy.md` (Reguły)        | jw.                                                                                                                                                                                                                                                                                                                                                                                     |
| B7 Reguły: planowanie                        | `konteksty/planowanie.md` (Reguły)      | wiersz o usuwaniu grupy z szablonu: w `przepisy.md` (grupy), z odsyłaczem z planowania                                                                                                                                                                                                                                                                                                  |
| B7 Reguły: wersjonowanie i wydania           | `przekrojowe/wydania.md`                |                                                                                                                                                                                                                                                                                                                                                                                         |
| B8 Decyzje produktowe (1–11)                 | `decyzje.md`                            | konteksty odsyłają do numeru decyzji                                                                                                                                                                                                                                                                                                                                                    |
| B9 Wdrożenie z perspektywy biznesu           | `przeglad.md` (Wdrożenie)               | scalić z wierszami F10 „Wdrożenie”, „Bezpieczeństwo”                                                                                                                                                                                                                                                                                                                                    |
| B10 Kierunki rozwoju                         | `otwarte-pytania.md` (Kierunki rozwoju) | dopisać decyzję: `/komponenty` → Storybook (planowane)                                                                                                                                                                                                                                                                                                                                  |
| B11 Wersja 2-minutowa, historie STAR 1–4     | `rozmowa.md`                            |                                                                                                                                                                                                                                                                                                                                                                                         |
| B12 Pytania rekrutera 1–16                   | `rozmowa.md` (Pytania produktowe)       | odpowiedzi skrócić tam, gdzie powtarzają `decyzje.md` (np. 5, 8), z odsyłaczem                                                                                                                                                                                                                                                                                                          |
| B13 Ustalone odpowiedzi (dawniej otwarte)    | `rozmowa.md` (Pytania spoza repo)       | wiersz „metryki” scalić z B12 pyt. 6                                                                                                                                                                                                                                                                                                                                                    |
| B14 Co się zmieniło + 5× „Aktualizacja”      | usunięte                                | fakty już są w treści albo trafiają: „Do powiedzenia na rozmowie” z aktualizacji → sekcje „Na rozmowie” w `interfejs.md` (listy wyboru, wyszukiwanie produktu) i `przepisy.md` (zalecana liczba porcji); „znany błąd kolejności miar” → sprzeczność S1                                                                                                                                  |
| F0 nagłówek, spis treści                     | `README.md`                             | spis plików zamiast spisu sekcji                                                                                                                                                                                                                                                                                                                                                        |
| F1 Mapa systemu                              | `przeglad.md`                           | poprawić S2                                                                                                                                                                                                                                                                                                                                                                             |
| F2 Aktorzy i uprawnienia                     | `przeglad.md`                           | scalić z B3                                                                                                                                                                                                                                                                                                                                                                             |
| F3 Mapa ekranów (web, admin)                 | `przeglad.md`                           | jedna tabela; konteksty odsyłają do wierszy                                                                                                                                                                                                                                                                                                                                             |
| F4 wstęp + wspólny wzorzec błędów            | `przeglad.md` (Błędy i walidacja)       | razem z F7 „zasada warstw” i F11 pyt. 21; poprawić S3 (liczba UC)                                                                                                                                                                                                                                                                                                                       |
| UC-W1, UC-W2, UC-W3, UC-W4                   | `konteksty/planowanie.md` (Profil)      |                                                                                                                                                                                                                                                                                                                                                                                         |
| UC-W5, UC-W6, UC-W7, UC-W10                  | `konteksty/planowanie.md` (Plan dnia)   |                                                                                                                                                                                                                                                                                                                                                                                         |
| UC-W8 (usunięty)                             | `konteksty/planowanie.md`               | nagłówek UC-W8 z krótką notką o usuniętej funkcji i migracji (zgodnie z instrukcją functional-analyst); szczegóły w `decyzje.md` nr 9 i `rozmowa.md` pyt. tech. 18                                                                                                                                                                                                                      |
| UC-W9                                        | `konteksty/przepisy.md`                 |                                                                                                                                                                                                                                                                                                                                                                                         |
| UC-A1, UC-A2, UC-A3, UC-A4, UC-A5            | `konteksty/katalog.md`                  | szczegóły `Select`/`Combobox` w UC-A1, A2 skrócić do zdania + odsyłacz do `interfejs.md`                                                                                                                                                                                                                                                                                                |
| UC-A6, UC-A7, UC-A8, UC-A9, UC-A10           | `konteksty/przepisy.md`                 | jw. dla UC-A7, A8                                                                                                                                                                                                                                                                                                                                                                       |
| UC-A11                                       | `konteksty/ustawienia.md`               |                                                                                                                                                                                                                                                                                                                                                                                         |
| UC-A12                                       | `przekrojowe/interfejs.md`              | tu pełny opis zachowania `Select`/`MultiSelect`/`Combobox`                                                                                                                                                                                                                                                                                                                              |
| UC-D1                                        | `przekrojowe/wydania.md`                |                                                                                                                                                                                                                                                                                                                                                                                         |
| F5 Cykl życia: produkt                       | `konteksty/katalog.md`                  |                                                                                                                                                                                                                                                                                                                                                                                         |
| F5 Cykl życia: przepis                       | `konteksty/przepisy.md`                 |                                                                                                                                                                                                                                                                                                                                                                                         |
| F5 Cykl życia: posiłek                       | `konteksty/planowanie.md`               |                                                                                                                                                                                                                                                                                                                                                                                         |
| F6 Algorytm, przykład 3 porcji, zaokrąglenia | `konteksty/przepisy.md`                 | scalić z F11 pyt. 2 i 13 (w `rozmowa.md` krótka odpowiedź + odsyłacz)                                                                                                                                                                                                                                                                                                                   |
| F6 Ten sam przepis w planie (1 porcja)       | `konteksty/planowanie.md`               | odsyła do algorytmu w `przepisy.md`                                                                                                                                                                                                                                                                                                                                                     |
| F7 Zasada warstw walidacji                   | `przeglad.md` (Błędy i walidacja)       |                                                                                                                                                                                                                                                                                                                                                                                         |
| F7 Tabela walidacji                          | rozdzielona                             | Product*, MeasureUnit, Miara produktu → `katalog.md`; RecipeGroup*, Recipe*, Składnik, Zamiennik, Produkt w przepisie, Publikacja → `przepisy.md`; Profile*, Szablon, MealTime, DayPlan*, Data planu, Wybór przepisu, Stan posiłku*, Porcje posiłku → `planowanie.md`; Ustawienia → `ustawienia.md`; Pole `required` → `interfejs.md`; Równoległy zapis → `przeglad.md` (Współbieżność) |
| F7 Ostrzeżenia kcal + przykłady z seeda      | rozdzielone                             | produkt (+ Szpinak, Bulgur) → `katalog.md`; zamiennik (+ Jajecznica) → `przepisy.md`; `ustawienia.md` ma progi i odsyła do obu                                                                                                                                                                                                                                                          |
| F8 erDiagram, agregaty, decyzje w schemacie  | `przeglad.md` (Model danych)            | całość w przeglądzie; konteksty mają tylko swoje agregaty i odsyłacz                                                                                                                                                                                                                                                                                                                    |
| F8 Zapis przepisu (transakcja, usuń i wstaw) | `konteksty/przepisy.md`                 | scalić z F11 pyt. 16                                                                                                                                                                                                                                                                                                                                                                    |
| F9 Przepływ żądania (sequenceDiagram)        | `przeglad.md`                           |                                                                                                                                                                                                                                                                                                                                                                                         |
| F10 Wymagania niefunkcjonalne                | `przeglad.md`                           | wiersze „Komponenty klienckie i lint UI”, „Dostępność i język” → `interfejs.md`; „Wersjonowanie” → `wydania.md`; „Mobile-first” zostaje w przeglądzie, szczegóły w `interfejs.md`                                                                                                                                                                                                       |
| F11 Pytania techniczne 1–29                  | `rozmowa.md` (Pytania techniczne)       | pogrupować: architektura (1, 6, 7, 12, 20, 21), reguły i przeliczenia (2, 3, 11, 13, 15, 16), planowanie (8, 9, 10, 14, 18, 19), współbieżność (4, 17), testy (5), wydania (22–25), interfejs (26–29)                                                                                                                                                                                   |
| F12 Ćwiczenia 1–15                           | `rozmowa.md` (Ćwiczenia)                | pogrupowane jak pytania                                                                                                                                                                                                                                                                                                                                                                 |
| F13 Rozbieżności                             | `otwarte-pytania.md`                    | po S1 sekcja zostaje pusta albo z nowymi rozbieżnościami z kroków 2–4                                                                                                                                                                                                                                                                                                                   |
| F13 Otwarte pytania 1–5                      | `otwarte-pytania.md`                    | pyt. 4 (kolejność miar) zmienić według S1                                                                                                                                                                                                                                                                                                                                               |
| F13 Ustalone 0–11                            | `decyzje.md` (Drobne decyzje)           | zrobione rzeczy bez historii „zrobione w commicie X”, tylko decyzja i stan                                                                                                                                                                                                                                                                                                              |
| F14 Co się zmieniło + 5× „Aktualizacja”      | usunięte                                | fakty sprawdzone, że są w treści UC (np. `Combobox` w UC-A8, „Zalecana liczba porcji” w UC-W9)                                                                                                                                                                                                                                                                                          |

**Sprzeczności do rozstrzygnięcia według kodu (krok 3–4):**

- **S1 kolejność miar produktu.** F13 i B „Aktualizacja 2026-12-04” mówią o kolejności „dowolnej z bazy”. Kod: `toProduct` w `packages/core/src/infrastructure/prisma/mappers.ts` sortuje miary po nazwie (`sortByName`), więc kolejność jest stała, alfabetyczna (może się różnić od kolejności wpisania). Opisać tak; otwarte pytanie zamienić na „czy kolejność ma być kolejnością wpisania” albo usunąć.
- **S2 podgląd w przeglądarce.** F1: „jedyny kod domeny w przeglądarce to podgląd w formularzu przepisu”. Kod: `@sano/core/preview` używają też `product-form.tsx` i `kcal-warning.tsx` (ostrzeżenie kcal produktu). Poprawić na „formularze przepisu i produktu”.
- **S3 liczba przypadków użycia.** F4: „9 w web i 11 w adminie, razem 20”, a są UC-A1…A12 (12) i UC-D1. Policzyć od nowa (fasady: web 12 operacji, admin 24 — sprawdzić przy pisaniu).
- **S4 rozmiar `select/`.** F11 pyt. 26: „ok. 1300 linii”, `wc -l` daje 1682. Pisać „ok. 1700” albo bez liczby.
- **S5 aktualizacja „listy wyboru Select i MultiSelect”** (B) mówi, że formularze używają natywnych list — nieaktualne, w treści już poprawione; przy przenoszeniu nie przenosić.

## Pliki

- Nowe: `docs/learning/README.md`, `przeglad.md`, `slownik.md`, `decyzje.md`, `rozmowa.md`, `otwarte-pytania.md`, `konteksty/{katalog,przepisy,planowanie,ustawienia}.md`, `przekrojowe/{interfejs,wydania}.md`.
- Usunięte: `docs/learning/opis-biznesowy.md`, `docs/learning/opis-funkcjonalny.md`.
- Zmienione: `.claude/agents/business-analyst.md`, `.claude/agents/functional-analyst.md`, `.claude/commands/opisy.md`, `CLAUDE.md` (Workflow pkt 9, Kontekst). `tasks/lessons.md` bez zmian (reguła wskazuje katalog).
- Bez zmian: kod, `docs/architecture.md`, `docs/conventions.md`, ADR (chyba że pytanie 3 rozszerzy zakres).

## Ryzyka

- **Utrata treści przy dzieleniu** (UC, pytania, historie STAR). Ochrona: mapa przeniesień i skrypt porównujący identyfikatory przed/po; stare pliki usuwane dopiero w kroku 6.
- **Sprzeczne fakty** w sekcjach aktualizacji: rozstrzyga kod, nie nowsza sekcja; niejasne idą do `otwarte-pytania.md`.
- **Duplikacja z `docs/architecture.md` i ADR**: `docs/learning` tłumaczy i odsyła, nie kopiuje decyzji; ryzyko rozjazdu przy kolejnych zmianach.
- **Agenci równolegle na tych samych plikach** (każdy kontekst ma część biznesową i funkcjonalną): nadpisanie edycji. Rozwiązanie zależy od pytania 2.
- **Więcej plików = więcej do aktualizacji**: agent musi wiedzieć, który plik dotyczy zmiany; mapa „katalog w kodzie → plik” w instrukcji agentów.
- Commit `/opisy` po każdej funkcji będzie dotykał kilku plików zamiast dwóch (akceptowalne).

## Weryfikacja

- Skrypt w scratchpadzie: identyfikatory UC, liczba pytań rekrutera, historii STAR i diagramów Mermaid przed i po; linki względne i ścieżki kodu w backtickach istnieją w repo.
- `pnpm format:check`; podgląd Mermaid.
- Grep po starych nazwach plików.
- Próbne `/opisy` po kroku 5 (bez zmian w kodzie, więc oczekiwany wynik: brak zmian treści).

## Pytania

1. **Struktura**: czy taki podział (konteksty + przekrojowe + rozmowa) odpowiada propozycji z rozmowy 2026-12-03? Nie mam jej zapisanej, więc odtworzyłem z kontekstów w kodzie. Alternatywa: zostawić podział biznes/funkcje i tylko w każdym z nich pliki per kontekst (`biznes/przepisy.md`, `funkcje/przepisy.md`). Rekomendacja: jeden plik na kontekst z obiema perspektywami (cała wiedza o przepisach w jednym miejscu).
2. **Agenci**: przy jednym pliku na kontekst obaj agenci piszą do tych samych plików. Opcje: (a) `/opisy` uruchamia ich po kolei (biznes, potem funkcje), każdy edytuje tylko swoje sekcje; (b) scalić w jednego agenta `learning-writer`. Rekomendacja: (a), zachowuje dwie perspektywy i nie ryzykuje nadpisania.
3. **Zakres „docs”**: tylko `docs/learning/`, czy także `docs/architecture.md` / `docs/conventions.md` (np. odchudzenie z rzeczy, które są w ADR)? Rekomendacja: tylko `docs/learning/`, reszta osobnym zadaniem, jeśli potrzeba.
4. **Historia zmian**: usunąć sekcje „Co się zmieniło / Aktualizacja” całkiem (historia w git i `CHANGELOG.md`)? Rekomendacja: tak; w `README.md` tylko „Stan na: data (commit)”.
5. **Kto pisze**: przepisuję sam, krok po kroku (wolniej, kontrola w każdym kroku), czy zlecam agentom analityków z nowymi instrukcjami od razu (szybciej, ale to test nowych instrukcji na pełnym przepisaniu)? Rekomendacja: sam w krokach 1–4, agenci dopiero przy próbnym `/opisy` w kroku 5.

---

# Zakończone: podmiana pozostałych list wyboru na `@sano/ui/select` (2026-12-04, commity 1bbfb64, 21da2d1)

Potem osobno: plan reorganizacji `docs/learning/` według kontekstów (propozycja z rozmowy 2026-12-03), a dalej plan „zdjęcie potrawy”.

## Cel

Wszystkie listy wyboru w obu aplikacjach na komponentach z `@sano/ui/select` (jeden wygląd, klawiatura, komunikaty), a `SelectField` i natywne `<select>` znikają. Kolejność z `tasks/ui-backlog.md` „Podmiana w kodzie”.

## Stan dziś

- **web `profile-form.tsx`**: w każdym posiłku szablonu `SelectField` „Pora” (3 opcje, `TIME_KIND_OPTIONS`) i „Grupa przepisów” (placeholder „Wybierz grupę…”). Kontrolowane przez stan wiersza; do akcji idzie JSON w ukrytym `meals`, więc listy nie mają `name`. Błędy wierszy przez `useRowErrors` (`rowError("meals.N.groupId")`).
- **admin `product-form.tsx`**: w każdym wierszu miar `SelectField name="measureUnitId"` (placeholder „Wybierz miarę…”); wiele wierszy o tej samej nazwie, kolejność w FormData = kolejność wierszy.
- **admin `ingredients-editor.tsx`**: w każdym składniku i zamienniku `SelectField` „Produkt” (`autoFocus` przy nowym wierszu, zmiana czyści miarę) i „Miara domowa” (placeholder zależny od produktu, `disabled` bez produktu albo bez miar). Do akcji idzie JSON w ukrytym `ingredients`, listy bez `name`. Produktów będzie dużo (dziś 15 w seedzie).
- **admin `recipe-filters.tsx`, `product-filters.tsx`**: Server Components z `next/form` (GET), natywne `<select name defaultValue key>` („Wszystkie” + opcje), przycisk „Filtruj”. Dziś działają bez JS.
- `SelectField` używają tylko te trzy formularze; `apps/web/CLAUDE.md` i `packages/ui/CLAUDE.md` go wymieniają.

## Propozycje do akceptacji

- P1. **Nowy `Combobox` (lista z wyszukiwaniem) dla produktów** w składnikach i zamiennikach: pole tekstowe `role="combobox"` (`aria-autocomplete="list"`), wpisywanie filtruje pozycje **po fragmencie nazwy, bez polskich znaków i wielkości liter** („lo” znajdzie „Łosoś”, „jogurt” znajdzie „Skyr jogurt”), strzałki / Enter / Escape jak w `Select`, lista w top layer z tych samych części (`useListbox`, `ListboxPopup`, `ListboxOption`), `required`, `autoFocus`, `size`. Po wyjściu z pola bez wyboru tekst wraca do nazwy wybranego produktu (albo pusty). Brak wyników: „Brak pasujących pozycji”. `Select` przy produktach byłby słaby: wpisywanie szuka tylko po początku nazwy, a przewijanie setek pozycji jest wolne.
- P2. **Reszta na `Select`**: pora i grupa w profilu (`size="lg"`, web jest mobile-first), miara w produkcie (`name="measureUnitId"`), miara w składniku (z `disabled` jak dziś), filtry statusu i grupy (`name`, `defaultValue`, `key` z wartością z adresu, placeholder „Wszystkie”). Pora (3 opcje) zostaje listą; przełącznik `SegmentedControl` z backlogu to osobny temat.
- P3. **Filtry bez JS:** `Select` przed hydratacją nie otwiera listy (ukryty input wysyła wartość domyślną, „Filtruj” działa). Admin to narzędzie desktopowe z JS, więc proponuję to zaakceptować i zmienić zdanie „działa bez JS” w komentarzu.
- P4. **Usunięcie `SelectField`** z `@sano/ui` po podmianie; aktualizacja `packages/ui/CLAUDE.md`, `apps/web/CLAUDE.md`, `tasks/ui-backlog.md`.
- P5. **Changesety:** `--patch @sano/web` (profil: nowy wygląd list), `--minor @sano/admin` (wyszukiwanie produktu w składnikach to nowa funkcja; listy miar i filtrów w tym samym wpisie).

## Plan

- [x] 1. **`Combobox` w `@sano/ui/select` (P1)** + sekcja na `/komponenty`.
      Zrobione (2026-12-03): `packages/ui/src/select/combobox.tsx` — `<input role="combobox" aria-autocomplete="list">` w ramce pola (obramowanie fokusu przez `focus-within`), filtr `normalizeForSearch` (małe litery, NFD bez znaków diakrytycznych, `ł`→`l`, fragment nazwy), wpisanie otwiera listę z aktywną pierwszą pozycją, Enter wybiera, Escape i wyjście z pola przywracają nazwę wybranej pozycji, pusty tekst przy wyjściu czyści wybór, „Brak pasujących pozycji”, ✓ przy wybranej, szewron przełącza listę myszą bez zabierania fokusu, ukryty input tylko z wybraną wartością z `options`, `required` przez `useRequired` (znacznik na polu tekstowym), `useFormReset`, `autoFocus`, `size`. `useListbox`: tryb `editable` (znaki/Spacja/Home/End dla pola, zamknięta lista nie przechwytuje Enter, Tab bez wyboru, pusta lista się otwiera), `openAt` i `highlight` w zwracanym obiekcie, zdarzenia na `HTMLElement`. Eksport w `select.ts`, `packages/ui/CLAUDE.md`, `ui-backlog.md` (P1 Combobox). `/komponenty`: sekcja „Lista z wyszukiwaniem (Combobox)”. Sprawdzone: lint, typecheck, format; Playwright `check-combobox.cjs` 27/27 (required z komunikatem i fokusem, „lo” → Łosoś + Masło orzechowe, „NAT”, „kasza g”, brak wyników i Enter bez wysyłki, wybór Enterem i kliknięciem z fokusem w polu, Escape/Tab przywracają nazwę, FormData `p16`, wartość po akcji, reset, kontrolowany: pusty tekst czyści wartość, zablokowany, 390 px lista w oknie), `check-select.cjs` bez regresji (test „wystaje poza kontener” ustawia teraz kontener na górze ekranu: nowa sekcja przesunęła układ i lista słusznie otwierała się w górę), konsola czysta; zrzuty.
- [x] 2. **web: profil (`Select size="lg"`)**.
      Zrobione (2026-12-03): `profile-form.tsx` — „Pora” i „Grupa przepisów” jako `Select size="lg"` (`onValueChange`; wartości dalej w ukrytym JSON `meals`, listy bez `name`; błędy wierszy przez `rowError`). Changeset `--patch @sano/web`. Sprawdzone: typecheck, lint; Playwright 390 px (`check-profile.cjs`, dotyk) 18/18 bez zapisu danych: pole i pozycje listy 44 px, zmiana pory przełącza pola godzin i JSON, wybór grupy, wysyłka nowego profilu bez grup → błąd serwera „Wybierz grupę przepisów” przy polu z `aria-invalid`, wybory zostają po błędzie, dodany posiłek ma obie listy, profil testowy nie powstał, „Domowy” pokazuje zapisane pory i grupy; konsola czysta; zrzut (lista otwiera się w górę nad dolnym paskiem).
- [x] 3. **admin: miary produktu (`Select`)**.
      Zrobione (2026-12-03): `product-form.tsx` — miara w wierszu jako `Select name="measureUnitId"` (`onValueChange`, placeholder „Wybierz miarę…”). Akcja paruje `measureUnitId` z `measureGrams` po indeksie: `Select` z wybranym placeholderem wysyła `""` (jak natywny), więc kolejność się zgadza. Sprawdzone: typecheck, lint; Playwright 1280 px (`check-product.cjs`) 8/8 na szkicu testowym, usuwanym po teście: dwa wiersze, FormData `measureUnitId` = [id, ""] w kolejności wierszy (Next dodaje przedrostek `_1_` do nazw pól akcji), błąd „Wybierz miarę” przy wierszu 2, wybór wiersza 1 po błędzie, zapis i przeładowanie, szkic usunięty, konsola czysta.
      **Znaleziony błąd sprzed zmiany (nie poprawiony, do decyzji):** miary produktu wracają z bazy w dowolnej kolejności — `productInclude` w `packages/core/src/infrastructure/prisma/mappers.ts` ładuje `measures` bez `orderBy` (po zapisie „sztuka, łyżka” formularz pokazał „łyżka, sztuka”). Kolumny pozycji w `HouseholdMeasure` nie ma; sortowanie po nazwie miary nie wymaga migracji.
- [x] 4. **admin: składniki przepisu** — produkt (`Combobox`), miara (`Select`).
      Zrobione (2026-12-03): `ingredients-editor.tsx` (`AmountFields`, wspólne dla składnika i zamiennika) — produkt jako `Combobox` („Wpisz nazwę produktu…”, etykiety z kcal/100 g i statusem jak dotąd; zmiana albo wyczyszczenie produktu czyści miarę), miara jako `Select` (placeholder i `disabled` jak dotąd). Wartości dalej w ukrytym JSON `ingredients`. Sprawdzone: typecheck, lint; Playwright 1280 px (`check-ingredients.cjs`) 18/18 na szkicu testowym, usuwanym po teście: fokus w polu produktu po „Dodaj składnik”, „indyk” / „chleb bez” / „cuk” znajdują właściwe produkty, Enter wybiera, miara odblokowana dla produktu z miarami, zmiana produktu czyści miarę, produkt bez miar blokuje miarę, podgląd makro na żywo, zamiennik z wyszukiwaniem, błąd serwera gramów składnika 2 z produktami zachowanymi po błędzie, zapis i przeładowanie (składniki i zamiennik), szkic usunięty, konsola czysta; zrzut. Dodane na prośbę użytkownika: nowy zamiennik dostaje fokus w polu produktu (ten sam `focusKey`, klucze ze wspólnego licznika); test sprawdza fokus `substitute-N-product`.
- [x] 5. **admin: filtry przepisów i produktów (`Select`)**.
      Zrobione (2026-12-03): `recipe-filters.tsx` (status, grupa) i `product-filters.tsx` (status) — `Select` z `name`, `defaultValue` z adresu, `key` z wartością (reset po nawigacji), placeholder „Wszystkie”; `STATUS_SELECT_OPTIONS` w `features/status/status.ts`. Wysyłka tylko „Filtruj”; komentarze opisują brak rozwijania przed hydratacją (decyzja 3). Sprawdzone: typecheck, lint; Playwright 1280 px (`check-filters.cjs`) 12/12: start „Wszystkie”, wybór nie wysyła, „Filtruj” → `?grupa=` i zawężona lista, pole po nawigacji, status w adresie i polu, „Wyczyść” wraca do „Wszystkie”, wstecz i wejście z adresem pokazują filtry z adresu, produkty: status i „Wyczyść”, konsola czysta; zrzut.
- [x] 6. **Usunięcie `SelectField` (P4)**, dokumentacja pakietu i aplikacji, `ui-backlog.md` odhaczony.
      Zrobione (2026-12-03): `packages/ui/src/forms/select-field.tsx` usunięty (eksport z `index.ts` też), komentarze w `select.tsx` i `parts.tsx`, `packages/ui/CLAUDE.md`, `apps/web/CLAUDE.md`, `ui-backlog.md` (pozycje podmiany odhaczone). Changeset `--minor @sano/admin` (`.changeset/tricky-radios-occur.md`). Sprawdzone: brak użyć `SelectField` poza `docs/learning` (zaktualizuje `/opisy`), lint, typecheck, format, `next build` obu aplikacji; wszystkie skrypty Playwright w scratchpadzie (`check-select`, `check-combobox`, `check-recipe-groups`, `check-product`, `check-ingredients`, `check-filters`, `check-profile`, `check-servings`) — WSZYSTKO OK, szkice testowe usunięte.
- [x] 7. Changesety (P5), `/review`, poprawki, commit, `/opisy`.
      Review (2026-12-04): błąd parowania miar produktu (`Select` nie wysyła wartości spoza listy → przesunięcie `measureUnitId`/`measureGrams`/`measureId` po indeksie; scenariusz z pustym placeholderem reviewera nie zachodzi — test pokazał `""`) poprawiony: własny ukryty `measureUnitId` w każdym wierszu (`""` dla wartości spoza listy), JSDoc `Select.name`. `Combobox`: pusty tekst nic nie podświetla (Enter/wyjście czyszczą wybór bez wysyłki), Tab zatwierdza podświetlenie, `aria-live` z liczbą wyników („2 wyniki”, odmiana w `normalize.ts`), brak wyników jako `role="presentation"`, id pozycji z wartości (`optionKey` w `useListbox`), klik zaznacza tekst, `searchText` w `SelectOption` (składniki szukają po nazwie produktu), Enter w kompozycji IME pominięty, zmiana wartości z zewnątrz w trakcie pisania przywraca nazwę, klik otwiera przez `openAtSelected`, znormalizowane etykiety liczone raz (`useMemo`), `productOptions` w `useMemo`; `normalizeForSearch` w zwykłym module `select/normalize.ts` (bez eksportu z wejścia `"use client"`); JSDoc o warunkach użycia w web (iOS, `text-base`, cel dotyku). Filtry: id z przedrostkiem strony (`recipe-filter-*`, `product-filter-*`). Komentarze `useListbox` i `ListboxPopup`, changeset admina (fokus zamiennika). Nie zmienione: komentarz filtrów o „Wszystkie” (test pokazuje `?status=` jak dawniej). Sprawdzone: lint, typecheck, format, `next build` admina; Playwright: `check-combobox` (nowe R1–R4, R9), `check-ingredients` (R5: „kcal”, „100” bez wyników), `check-filters` (brak powtórzonych id po nawigacji `/` → `/produkty`), pozostałe skrypty bez regresji — WSZYSTKO OK, szkice testowe usunięte. Commit 1bbfb64, opisy 21da2d1.

## Pliki

- `packages/ui/src/select/combobox.tsx` (nowy), `use-listbox.ts`, `parts.tsx`, `select.ts` (eksport), `packages/ui/src/forms/select-field.tsx` (usunięty), `packages/ui/src/index.ts`, `packages/ui/CLAUDE.md`
- `apps/web/src/features/profile/profile-form.tsx`, `apps/web/CLAUDE.md`
- `apps/admin/src/features/products/product-form.tsx`, `apps/admin/src/features/recipes/ingredients-editor.tsx`, `apps/admin/src/features/recipes/recipe-filters.tsx`, `apps/admin/src/features/products/product-filters.tsx`, `apps/admin/src/features/ui-showcase/select-showcase.tsx`
- `.changeset/*.md`, `tasks/ui-backlog.md`, `tasks/todo.md`

## Ryzyka

- **Combobox a fokus i blur:** pole tekstowe traci fokus przy kliknięciu w listę, jeśli lista nie blokuje `mousedown` (dziś blokuje); przywracanie tekstu po wyjściu nie może nadpisać wyboru zrobionego kliknięciem.
- **Testy na danych użytkownika:** profil „Domowy” i opublikowane przepisy to prawdziwe dane (lessons). Testy na nowym profilu / szkicu testowym, usuwane albo przywracane po teście; bez `pnpm db:seed`.
- **Wiele pól o tej samej nazwie (`measureUnitId`):** kolejność ukrytych inputów musi odpowiadać kolejności wierszy; pusty wiersz musi wysłać `""` (placeholder), jak natywny select, bo akcja paruje miary z gramami po indeksie.
- **`autoFocus` przy dodaniu składnika:** dziś na natywnym `<select>`; w `Combobox` musi trafić w pole tekstowe.
- **Filtry jako Server Components:** `Select` to komponent kliencki w środku `next/form`; `key` z wartością z adresu musi nadal resetować pole po „Wyczyść” (nawigacja kliencka).
- **Web na telefonie:** lista w top layer przy klawiaturze ekranowej i przybliżeniu (poprawione w 0b4fded), sprawdzić na 390 px.

## Weryfikacja

Playwright (1280 px admin, 390 px web) na `pnpm dev` (`localhost`), zrzuty, lint (z `packages/ui`), typecheck, format, `next build` obu aplikacji. Skrypty w scratchpadzie sesji (`check-select.cjs`, `check-recipe-groups.cjs`, `check-servings.cjs` + nowe).

## Pytania (odpowiedzi 2026-12-03: plan zaakceptowany, czyli rekomendacje)

1. `Combobox` dla produktów **od razu**.
2. Wyszukiwanie **po fragmencie nazwy, bez polskich znaków i wielkości liter**.
3. Filtry bez działania przed hydratacją — **akceptuję**.
4. Pora w profilu **zostaje listą** (`Select size="lg"`); przełącznik segmentowy osobno.

---

# Zakończone: poprawki — grupy przepisu jako multiselect (admin), zalecana liczba porcji (web) (2026-12-03, commity 0b4fded, b279f5e, e4c3e90)

Kolejność: te poprawki przed zadaniem „zdjęcie potrawy” (niżej, plan czeka na akceptację).

## Cel

1. Admin: wybór grup przepisu przez `MultiSelect` z `@sano/ui/select` (commit 35deffb) zamiast listy checkboxów w `recipe-form.tsx`.
2. Przed podmianą `MultiSelect`/`Select` dostają dwie poprawki z decyzji użytkownika (`tasks/ui-backlog.md`, „Decyzje użytkownika”): lista nie jest przycinana przez kontener z `overflow` (decyzja 1) i pole `required` pokazuje komunikat przy wysyłce bez wyboru (decyzja 2).
3. Web: gdy bazowa liczba porcji przepisu > 1, ekran przepisu pokazuje „Zalecana liczba porcji: x”. Przy bazowej = 1 bez zmian.

## Stan dziś

- Formularz przepisu wysyła grupy jako wiele pól `groupId` (`actions.ts`: `formData.getAll("groupId")`), walidacja „co najmniej jedna” w `recipe-input.ts` (błąd `groupIds`). `MultiSelect` z `name="groupId"` daje ten sam FormData, więc akcja i core bez zmian.
- `MultiSelect`: lista `absolute` w polu (kontener z `overflow` ją przytnie), `required` = tylko `aria-required`.
- `ServingsStepper` pokazuje „Przepis bazowo: N porcji” tylko, gdy wybrana liczba ≠ bazowej.

## Propozycje do akceptacji

- P1. **Lista w top layer przez Popover API** (`popover="manual"`, `showPopover()` po otwarciu): nic jej nie przytnie ani nie przykryje, bez portalu i bez `z-index`. Pozycja `position: fixed` liczona z `getBoundingClientRect()` pola (szerokość = szerokość pola, w dół albo w górę jak dziś), aktualizowana przy przewinięciu i zmianie rozmiaru (mechanizm już jest). CSS anchor positioning odpada: Safari/iOS go nie obsługuje w pełni. Popover API: wszystkie aktualne przeglądarki.
- P2. **Komunikat `required` po stronie klienta:** przy `submit` formularza pole `required` bez wyboru zatrzymuje wysyłkę, pokazuje komunikat (`requiredMessage`, domyślnie „Wybierz pozycję” / „Wybierz co najmniej jedną pozycję”) w tym samym miejscu co `error` i przenosi fokus na pole. Komunikat znika po wyborze. Walidacja w Server Action zostaje (źródło prawdy). Działa też z `submitWithoutReset` (nasłuchy `submit` na samym formularzu: `capture` waliduje, zwykły zatrzymuje propagację i daje fokus; przed handlerem Reacta na korzeniu).
- P3. **Formularz przepisu:** `MultiSelect` z `name="groupId"`, `required`, `requiredMessage="Wybierz co najmniej jedną grupę"`, `error={fieldError(state, "groupIds")}`, podpowiedź jak dziś („W aplikacji „Zmień przepis” podpowiada…”). Pusty słownik grup: zostaje tekst z linkiem do `/grupy` zamiast pola.
- P4. **Zalecana liczba porcji** jako stała linia pod „Ile porcji chcesz zrobić?” w `ServingsStepper`: „Zalecana liczba porcji: 4” (zawsze, gdy bazowa > 1, także po −/+). Zastępuje „Przepis bazowo: …”. Tylko ekran przepisu (posiłek w planie to zawsze 1 porcja).

## Plan

- [x] 1. **`@sano/ui/select`: lista w top layer (P1).**
      Zrobione (2026-12-03): `<ul popover="manual">` + `showPopover()` w `useLayoutEffect` (`use-listbox.ts`), położenie `position: fixed` liczone z prostokąta pola (`popupStyle`: lewa krawędź i szerokość pola, w dół albo w górę, odstęp 4 px; UA `inset: 0` / `margin: auto` nadpisane), przeliczane przy przewinięciu (strony i kontenera) i zmianie rozmiaru, najwyżej raz na klatkę; bez Popover API lista zostaje `fixed` z `z-30`. `placement` zastąpione `popupStyle`. `/komponenty`: sekcja „W kontenerze z overflow”. Sprawdzone: lint (z `packages/ui`), typecheck, format; Playwright na `localhost:7411/komponenty` (scratchpad sesji `check-select.cjs`, `BASE` w zmiennej): 36/36 — 25 dotychczasowych + 11 nowych (lista jest otwartym popoverem, wystaje poza kontener i jest klikalna przy dole, klik w opcję przełącza i zostawia listę z fokusem na polu, lista idzie za polem po przewinięciu kontenera i strony, szerokość = pole, klik obok / Escape / Tab zamykają), konsola czysta; zrzut.
- [x] 2. **`required` z komunikatem (P2)** w `Select` i `MultiSelect`.
      Zrobione (2026-12-03): hook `packages/ui/src/select/use-required.ts` — nasłuch `submit` na samym formularzu (przed obsługą Reacta na korzeniu): puste pole wymagane (brak wyboru albo placeholder; zablokowane pomijane) robi `preventDefault` + `stopPropagation`, więc nie rusza ani `submitWithoutReset`, ani `<form action>`; fokus dostaje pierwsze puste pole (`WeakSet` wysyłek), komunikat pokazuje każde puste. Komunikat ma pierwszeństwo przed `error` z serwera, znika po wyborze i po `form.reset()`. Props `requiredMessage` (domyślnie „Wybierz pozycję” / „Wybierz co najmniej jedną pozycję”). `/komponenty`: sekcja „Pole wymagane” (`useActionState` + `submitWithoutReset`). Sprawdzone: lint, typecheck, format; Playwright `localhost:7411/komponenty` 49/49 (13 nowych: zatrzymanie pustej wysyłki, oba komunikaty, fokus na pierwszym pustym, `aria-invalid`/`aria-describedby`, znikanie komunikatu tylko przy wybranym polu, fokus na jedynym pustym, wysyłka po wyborze z poprawnym FormData, wartości po akcji bez resetu, reset bez komunikatów), konsola czysta; zrzut.
- [x] 3. **Admin: grupy przepisu na `MultiSelect` (P3)** + changeset `--minor @sano/admin`.
      Zrobione (2026-12-03): `recipe-form.tsx` — `MultiSelect` (`name="groupId"`, kontrolowany przez dotychczasowy stan `groupIds`, `required` + „Wybierz co najmniej jedną grupę”, `error` z serwera, podpowiedź jako `hint`); pusty słownik grup: etykieta + tekst z linkiem do `/grupy`. Akcja, `recipe-input.ts` i core bez zmian. Przepis archiwalny ma osobny widok `RecipeReadOnly` (bez zmian). `.changeset/deep-apples-drive.md`. Sprawdzone: lint, typecheck, format; Playwright 1280 px (scratchpad `check-recipe-groups.cjs`) 14/14 na `localhost:7411`: nowy przepis bez grup (komunikat, brak wysyłki, fokus na polu, podpowiedź), edycja opublikowanego „Bulgur z indykiem i cukinią” (dodanie grupy, błąd serwera pustej nazwy — grupy zostają, zapis i przeładowanie, usunięcie wszystkich → komunikat, przywrócenie oryginalnych „Do 450 kcal, Obiady” i zapis), konsola czysta; zrzuty. Uwaga: komunikat klienta zatrzymuje wysyłkę, więc błędy serwera innych pól pojawią się dopiero po wybraniu grupy.
- [x] 4. **Web: zalecana liczba porcji (P4)** + changeset `--minor @sano/web`, zdanie w `docs/architecture.md#przeliczanie-porcji`.
      Zrobione (2026-12-03): `servings-stepper.tsx` — przy `baseServings > 1` stała linia „Zalecana liczba porcji: N” pod „Ile porcji chcesz zrobić?” (też po −/+), zamiast „Przepis bazowo: …” (to pokazywało się tylko przy zmienionej liczbie). Przy bazowej 1 brak linii. `.changeset/old-geese-sell.md`, `docs/architecture.md`. **Seed bez zmian:** ma już „Bulgur z indykiem i cukinią” z `servings: 2` (przeoczone przy pytaniu 2), a `pnpm db:seed` czyści profile i plany użytkownika. Sprawdzone: lint, typecheck, format; Playwright 390 px na `localhost:7410` (scratchpad `check-servings.cjs`) 9/9: Bulgur (linia przy wejściu, licznik od 2, po + i przy `?porcje=1` linia zostaje, brak „Przepis bazowo”), Owsianka z bazową 1 (brak linii, też przy `?porcje=3`), konsola czysta; zrzut sekcji składników.
- [x] 5. Lint, typecheck, format, `/review`, poprawki, commit, `/opisy`. Odhaczyć w `tasks/ui-backlog.md` pozycję `recipe-form.tsx` i decyzje 1–2.
      Review (2026-12-03): brak błędów; poprawione wszystkie ryzyka i uwagi stylu poza opisami (`/opisy`), treścią „Zalecana…” (decyzja użytkownika) i poziomem changesetów. `use-required.ts`: komunikat renderowany (`flushSync`) przed fokusem + `role="alert"`; fokus na pierwszym pustym polu w kolejności dokumentu bez timerów (nasłuch `capture` waliduje i stawia `data-required-missing`, zwykły robi `stopPropagation` i `querySelector`); ref wartości w `useLayoutEffect`; JSDoc (hydratacja, `onSubmitCapture`, zachowanie jak `:user-invalid`). `use-listbox.ts`: wysokość z `documentElement.clientHeight` (nie `innerHeight`), `maxHeight` z miejsca po wybranej stronie (120–288 px), nasłuch `visualViewport`, zamknięcie, gdy pole schowa się poza okno albo przewijany przodek, sprzątanie efektu robi `hidePopover()` + `close()` (`<Activity>`). Formularz przepisu: „Grupy” jako `fieldset`/`legend` `text-lg` (pole z ukrytą etykietą), błąd przy pustym słowniku z `id` i `role="alert"`. `scripts/dev-origins.ts` wspólne dla obu `next.config.ts` (import z `.ts`, `allowImportingTsExtensions`), tailscale z limitem 1 s i tylko w dev. `@types/react-dom` w `packages/ui`. Sprawdzone: lint, typecheck, format, `next build` obu aplikacji; Playwright: `check-select.cjs` (komunikat i `aria-invalid` w chwili fokusu, `role=alert`, lista zamknięta po schowaniu pola, niskie okno 844×340 — lista w oknie, nawigacja kliencka bez `pointerdown` nie zostawia nic w top layer i po powrocie lista zamknięta), `check-recipe-groups.cjs`, `check-servings.cjs` — wszystko OK, konsola czysta. Commit 0b4fded. `/opisy` zrobione; po nich komunikaty `required` bez kropki (jak błędy z serwera) i wpis w `ui-backlog.md` o zamykaniu listy.

## Pliki

- `packages/ui/src/select/` (`parts.tsx`, `use-listbox.ts`, `select.tsx`, `multi-select.tsx`), `packages/ui/CLAUDE.md`, `tasks/ui-backlog.md`
- `apps/admin/src/features/ui-showcase/select-showcase.tsx`
- `apps/admin/src/features/recipes/recipe-form.tsx`
- `apps/web/src/features/recipes/servings-stepper.tsx`
- `docs/architecture.md`, `.changeset/*.md`, `tasks/todo.md`

## Ryzyka

- **Popover w top layer a fokus i klik obok:** element w top layer nie jest potomkiem pola w drzewie renderowania, ale zostaje potomkiem w DOM, więc `rootRef.contains` i `onMouseDown` z `preventDefault` działają dalej; sprawdzić blur i klik w listę.
- **Pozycja `fixed` przy przewijaniu:** lista musi iść za polem (przeliczenie przy `scroll`); przy szybkim przewijaniu możliwe opóźnienie o klatkę.
- **Walidacja klienta a `submitWithoutReset`:** zatrzymanie wysyłki musi nastąpić przed wywołaniem akcji; sprawdzić, że błąd klienta nie czyści błędów serwera innych pól.
- **Reset formularza React 19:** wybór grup musi zostać po błędzie walidacji (lessons).

## Weryfikacja

Playwright 1280 px (admin, `/komponenty` i formularz przepisu) i 390 px (web), zrzuty, lint (z `packages/ui`), typecheck, format.

## Pytania (odpowiedzi 2026-12-03)

1. Treść: „Zalecana liczba porcji: x” w miejscu „Przepis bazowo: …” — **tak**.
2. Seed: **dopisać** przepis z bazową liczbą porcji > 1 (w kroku 4).
3. Domyślne komunikaty `required`: „Wybierz pozycję” / „Wybierz co najmniej jedną pozycję” — **tak**.

---

# Zakończone: zdjęcie potrawy — upload w adminie (Garage, S3), wyświetlanie w web (2026-12-09, commity c4b34e5 i opisy po nim)

## Stan końcowy (2026-12-09)

- Kod i ADR 008 są źródłem prawdy. Propozycje P1–P5 i opisy kroków niżej to zapis z czasu planowania i pracy; różnice względem końcowego kodu: zwykły `<img srcSet>` (`RecipePhoto`, `PlateIllustration` w `@sano/ui`) zamiast `next/image` z `loader` i komponentów `RecipeImage` / `RecipeImagePlaceholder`; nazwy plików z losowym identyfikatorem wgrania zamiast skrótu treści (błąd z review B1); porty `RecipeImageReader` / `RecipeImageStore` zamiast `RecipeImageStorage`; w web `sizes="(min-width: 28rem) 26rem, calc(100vw - 2rem)"`.
- Dalsze zadania (sierot, `srcSet`, optymalizacja przechowywania, `sharp` w obrazie web, szerokości w domenie) są w „Dług techniczny” na końcu pliku.
- Dane testowe w dev: trzy opublikowane przepisy mają zdjęcia z Wikimedia Commons (CC BY-SA 4.0, tylko lokalnie, nie commitować); `pnpm db:seed` odczepia je od przepisów.
- Na portach 7410/7411 działa Docker (`web`, `admin`). Przed `pnpm dev`: `docker compose stop web admin`.

## Cel

Admin dodaje, podmienia i usuwa zdjęcie przepisu w osobnym formularzu. Web pokazuje zdjęcie na ekranie przepisu (nad faktami) i jako miniaturę na liście wyboru przepisu (`/posilek/[n]`) oraz na karcie posiłku w planie dnia. Admin pokazuje miniaturę w tabeli przepisów. Przepis bez zdjęcia ma własną grafikę zastępczą w stylu „Zeszyt w kratkę”. Pliki leżą w darmowym serwerze S3 (Garage), a przeglądarka dostaje rozmiar dopasowany do ekranu.

## Odpowiedzi z 2026-12-04

1. Przechowywanie: **serwer S3** (pierwotnie MinIO, nie wolumen; serwer zmieniony w pkt 7).
2. Miniatura **także na karcie posiłku** w planie dnia.
3. Limity pasują (wejście do 10 MB, JPEG/PNG/WebP, WebP do 1600 px) **+ kilka rozdzielczości** (propozycja w P3).
4. Zdjęcie jako **osobny formularz** na stronie edycji przepisu.
5. `imageUrl` bez migracji: „chyba tak”, potwierdzone w pkt 9.
6. Brak zdjęcia: **kwadrat z własną grafiką** (moja ilustracja SVG w `@sano/ui`).
7. (N1) Serwer S3: **coś darmowego** zamiast MinIO. Wybór: Garage (P1).
8. (N2) Warianty 192 / 480 / 960 / 1600: **OK**.
9. (N3) **Bez migracji:** w bazie jeden adres zdjęcia, rozdzielczości dopisywane do nazwy pliku (P3).
10. (N4) Ekran przepisu bez zdjęcia: **obrazek z informacją o braku zdjęcia** (P5).

## Stan dziś (sprawdzone 2026-12-04)

- Schemat: `Recipe.imageUrl String?`. Domena, mapper, repozytorium i DTO (`RecipeSummaryDto`, `RecipeDetailsDto`, przepis w planie dnia `meal-planning/dto.ts`) przenoszą pole, ale nic go nie ustawia ani nie wyświetla.
- Docker Compose: `postgres`, `migrate`, `web`, `admin`; tylko wolumen `postgres-data`. `pnpm db:up` uruchamia sam `postgres`.
- `sharp` dopuszczony do buildu w `pnpm-workspace.yaml`. Web nie ma osobnej listy przepisów: „lista” to wybór przepisu dla posiłku.
- Next 16: Server Action ma limit 1 MB (`serverActions.bodySizeLimit`).

## Propozycje

- P1. **Garage w Compose, rozmowa przez API S3.** MinIO odpada: od października 2025 nie publikuje darmowych obrazów Dockera (tylko kod źródłowy), a repozytorium community jest zarchiwizowane i poprawki bezpieczeństwa trafiają tylko do płatnej wersji. Garage (AGPL, darmowy, jeden lekki proces, robiony pod małe instalacje self-hosted) ma klucze z uprawnieniami per bucket, czyli osobny klucz tylko do odczytu dla web. Alternatywa: RustFS (najbliższy zamiennik MinIO, ale stabilny dopiero od września 2026). Nowa usługa `garage` (obraz przypięty do wersji, wolumeny `garage-meta` i `garage-data`, `garage.toml` w repo, tylko w sieci Compose; w dev port S3 na 127.0.0.1 jak Postgres). Usługa jednorazowa `garage-init` (jak `migrate`, idempotentna): układ węzła, bucket `recipe-images`, klucz admina (odczyt i zapis) i klucz web (tylko odczyt). Core rozmawia przez `@aws-sdk/client-s3` za portem `RecipeImageStorage`, więc zmiana serwera S3 to tylko Compose. `pnpm db:up` uruchamia też Garage. ADR 008: dlaczego S3 i Garage, a nie wolumen ani MinIO; kopia zapasowa bucketu razem z bazą.
- P2. **Przeglądarka nie łączy się z Garage.** Obie aplikacje serwują pliki przez Route Handler `GET /zdjecia/[plik]` czytający z S3 przez fasadę core. Odpowiedź ma `Cache-Control: public, max-age=31536000, immutable`, 404 dla braku i walidację nazwy. Garage zostaje wewnątrz sieci, bez CORS i bez podpisanych adresów.
- P3. **Warianty tworzone przy uploadzie (admin, `sharp`):** obrót według EXIF, usunięcie metadanych (GPS), zapis WebP w rozmiarach:
  - `thumb`: kwadrat 192 px (wycięcie `attention`), na miniatury 64 px na ekranach 3×,
  - `480`, `960`, `1600`: dłuższy bok, proporcje oryginału.
    **Nazwy plików (N3, bez migracji):** w bazie `imageUrl = /zdjecia/<id przepisu>-<skrót treści>.webp` (wariant 1600). Pozostałe warianty mają rozmiar dopisany do nazwy: `<baza>_192x192.webp` (kwadrat) oraz `<baza>_480w.webp` i `<baza>_960w.webp`. Wysokość zależy od proporcji zdjęcia, dlatego przy szerokości jest tylko `w`. Adres wariantu buduje jedna funkcja w `@sano/core/format` (`recipeImageVariantSrc(url, szerokość)`). Plik nigdy się nie zmienia, więc podmiana zdjęcia to nowa nazwa. Zapisujemy WebP, nie PNG: zdjęcie w WebP jest kilka razy mniejsze. Web wyświetla przez `next/image` z własnym `loader` (szerokość → najbliższy wariant ≥), więc nie używa optymalizatora Next ani `sharp` w kontenerze web. Na ekranie przepisu pole 4:3 z `object-cover`.
- P4. **Osobny formularz „Zdjęcie”** na stronie edycji przepisu, z własną akcją (Dodaj / Zmień / Usuń z potwierdzeniem). Nowy przepis: najpierw zapis szkicu. Archiwalny: tylko podgląd (`isEditable`).
- P5. **Grafika zastępcza:** własna ilustracja SVG (talerz z widelcem rysowany „długopisem” na kratce, kolory z tokenów theme) jako komponent `RecipeImagePlaceholder` w `@sano/ui`. Na ekranie przepisu pole 4:3 z ilustracją i napisem „Brak zdjęcia” (N4). Na listach i karcie posiłku kwadrat 64 px z samą ilustracją, bo napis byłby nieczytelny; dostępna nazwa „Brak zdjęcia” w `aria-label`.

## Plan

- [x] 1. **Domena:** `Recipe.changeImage(key | undefined)` (tylko gdy `isEditable()`, inaczej `DomainError`); stałe `RECIPE_IMAGE_*` (maks. rozmiar wejścia, dozwolone typy, lista wariantów i ich szerokości). Weryfikacja: skrypt (szkic, opublikowany, odmowa na archiwalnym, usunięcie).
      Zrobione (2026-12-04): `packages/domain/src/recipes/recipe-image.ts` (stałe `RECIPE_IMAGE_MAX_BYTES` 10 MB, `RECIPE_IMAGE_INPUT_TYPES` JPEG/PNG/WebP, `RECIPE_IMAGE_THUMB_SIZE` 192, `RECIPE_IMAGE_WIDTHS` 480/960/1600, `RECIPE_IMAGE_FULL_WIDTH`, `isRecipeImageInputType`), eksport w `index.ts`. `recipe.ts`: `imageUrl` przeniesione z `RecipeDetails` (pola formularza) do `RecipeProps`, więc formularz nie może go ustawić; `update()` zachowuje zdjęcie; `changeImage(url | undefined)` (tylko `isEditable()`, bez pełnych reguł `create`, bo zdjęcie nie zmienia treści); walidacja adresu (niepusty, przycięty, ≤ 500 znaków) w `create` i `changeImage`, `restore` bez walidacji. `save-recipe.ts`: `recipe.update(toDetails(input))` bez ręcznego przenoszenia zdjęcia. Sprawdzone: lint, typecheck, prettier; skrypt `scratchpad (usunięty): step1-domain.mts` (uruchom z `packages/core`: `../db/node_modules/.bin/tsx <plik>`) 12/12: zmiana na szkicu i opublikowanym, usunięcie, zachowanie przy `update`/`publish`/`archive`, odmowa na archiwalnym, pusty i za długi adres odrzucone, `restore` bez walidacji.
- [x] 2. **Adresy wariantów (bez migracji):** `recipeImageVariantSrc(url, szerokość)` i lista szerokości w `@sano/core/format`, walidacja nazwy pliku (`<cuid>-<hex>(_192x192|_480w|_960w)?.webp`) w jednym miejscu. Weryfikacja: skrypt (adresy wszystkich wariantów, odrzucenie `../`, obcego rozszerzenia i nieznanego rozmiaru).
      Zrobione (2026-12-04): `packages/core/src/presentation/recipe-image.ts`, eksport w `@sano/core/format` (bez `server-only`, więc działa też w loaderze `next/image`). Nazwa bazowa `<uuid przepisu>-<16 znaków hex>`; pliki `<base>_192x192.webp`, `<base>_480w.webp`, `<base>_960w.webp`, `<base>.webp` (pełna 1600, jej adres jest w `imageUrl`). Funkcje: `recipeImageBaseName`, `recipeImageFileName(s)`, `recipeImageUrl`, `parseRecipeImageFileName` (ścisły regex, jedyna walidacja nazwy), `recipeImageBaseNameFromUrl`, `recipeImageVariantSrc`, `recipeImageSrcForWidth` (najmniejsza wersja ≥ szerokości, ponad 1600 → pełna); obcy adres zwracany bez zmian. **Ustalenie na krok 4:** use case nie importuje tych nazw (application → presentation tylko dla komunikatów, `packages/core/CLAUDE.md`); nazwy tworzy implementacja magazynu w infrastructure, a port zwraca gotowy `imageUrl` i usuwa po `imageUrl`. Sprawdzone: lint, typecheck, prettier; skrypt `scratchpad (usunięty): step2-format.mts` (z `packages/core`: `../db/node_modules/.bin/tsx <plik>`) 27/27: adresy wszystkich wersji, dobór wersji do szerokości 390/750/960/1200/3840, poprawne nazwy przyjęte, odrzucone `../`, `.png`, `_1600w`, `_100w`, podwójne rozszerzenie, wielkie litery, przedrostek, krótki skrót, pusty napis.
- [x] 3. **Garage w Compose i konfiguracja:** usługi `garage` i `garage-init`, wolumeny `garage-meta` i `garage-data`, `garage.toml`, zmienne `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`/`S3_SECRET_KEY` osobno dla web (odczyt) i admina (zapis) w `.env.example` i compose; `pnpm db:up` z Garage; `serverActions.bodySizeLimit: "11mb"` tylko w adminie. ADR 008, `docs/architecture.md#integracje-zewnętrzne`, `docs/decisions/002` (nowe usługi). Weryfikacja: `pnpm db:up` dwa razy (init idempotentny), bucket istnieje, klucz web czyta, ale nie może zapisać (`PutObject` → AccessDenied).
      Zrobione (2026-12-04): `docker/garage/garage.toml` (jeden węzeł, sqlite, region `garage`, sekrety z env `GARAGE_RPC_SECRET`/`GARAGE_ADMIN_TOKEN`), `docker/garage/init.sh` (obraz `curlimages/curl:8.17.0`, API admin v2: `GetBucketInfo`/`CreateBucket`, `GetKeyInfo`/`ImportKey`, `AllowBucketKey`; idempotentny). `docker-compose.yml`: `garage` (`dxflrs/garage:v2.6.0`, `server --single-node`, S3 na `127.0.0.1:${S3_HOST_PORT:-7439}`, admin 3903 tylko w sieci, healthcheck `/garage status`), `garage-init`, wolumeny `garage-meta`/`garage-data`; `S3_ENDPOINT`/`S3_REGION`/`S3_BUCKET` we wspólnym `app-env`; web dostaje tylko `S3_WEB_*`, admin `S3_ADMIN_*`; web i admin czekają na `garage-init`. `scripts/storage-env.sh` (`pnpm storage:env`): dopisuje brakujące `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` (wartości dev) i sekrety (losowe; klucze `GK`+24 hex, sekrety 64 hex), istniejących nie zmienia i nie wypisuje; wołają go `pnpm db:up` (teraz też `garage garage-init`) i `scripts/docker-up.sh` (decyzja użytkownika). `.env.example`: nowe zmienne (tylko dopisane, plik nieczytany). Admin `next.config.ts`: `experimental.serverActions.bodySizeLimit: "11mb"`. ADR 008 (całe zdjęcia: Garage, init, warianty, nazwy, proxy, alternatywy), ADR 002 (usługi, wolumeny, porty, backup), `docs/architecture.md` (Wdrożenie, Integracje zewnętrzne). Sprawdzone: `pnpm storage:env` dwa razy (drugi bez zmian), `pnpm db:up` → init „bucket, sano-admin, sano-web”, ponowny init bez dublowania; skrypt `scratchpad (usunięty): s3check/check.mjs` (`node --env-file=<repo>/.env check.mjs`) 8/8: admin put/get/delete, web get, web put i delete → `AccessDenied`, brak pliku → `NoSuchKey`; `persist.mjs`: plik przetrwał `docker compose restart garage`. `docker compose config` OK, lint, typecheck, `format:check` czyste. Pełny `pnpm docker:up` z aplikacjami: krok 9. Wzmianki „planowane” o uploadzie i Route Handlerze w `architecture.md` zaktualizować w krokach 5 i 7.
- [x] 4. **Core:** port `RecipeImageStorage` (`put`, `get`, `removeAll(klucz)`), implementacja `S3RecipeImageStorage`, obróbka `sharp` w osobnym module ładowanym tylko przez fasadę admina. Use case'y admina: `SetRecipeImage` (walidacja typu i rozmiaru, warianty, zapis do S3, zapis przepisu z kontrolą wersji, usunięcie starych wariantów po udanym zapisie; przy błędzie zapisu przepisu usunięcie nowych), `RemoveRecipeImage`; usunięcie szkicu usuwa też zdjęcie. Odczyt wariantu w obu fasadach. Weryfikacja: skrypt na dev Garage (JPEG z obrotem EXIF i GPS → 4 warianty WebP bez metadanych, wymiary zgodne; za duży i zły typ odrzucone; podmiana usuwa stare; zły klucz odrzucony).
      Zrobione (2026-12-04): **Domena:** port `RecipeRepository.changeImage(id, from, to)` (CAS na adresie, nie dla archiwalnego, bez zmiany wersji), `RECIPE_IMAGE_MAX_PIXELS` 50 Mpx; warianty liczone po szerokości (bez powiększania). **Core application:** porty `RecipeImageReader`/`RecipeImageStore` w `application/recipe-images.ts` (tag `core-app:shared`); `change-recipe-image.ts`: `SetRecipeImage` (pusty plik, typ JPEG/PNG/WebP, ≤ 10 MB → `ValidationError` pola `image`; reguła domeny przed obróbką; zapis plików → `changeImage` → usunięcie starych; przy konflikcie usuwa nowe, chyba że to te same pliki), `RemoveRecipeImage`, `removeRecipeImageQuietly` (błąd usuwania tylko w logu); `read-recipe-image.ts`: `ReadRecipeImage`; `DeleteRecipe` usuwa pliki po usunięciu szkicu. Fasady: admin `recipes.image.{set,remove,read}`, web `recipes.image.read`; `createAdminCore(repositories, images)`, `createWebCore(repositories, images, timeZone)`. **Infrastructure:** `prisma-recipe-repository.ts`: `changeImage` surowym SQL (`updateMany` ustawiłby `@updatedAt` = wersję formularza), `save` nie zapisuje już `imageUrl`; `infrastructure/storage/`: `s3-recipe-image-reader.ts` (`createS3Client`: path-style, sumy kontrolne `WHEN_REQUIRED`; odczyt z walidacją nazwy, `NoSuchKey` → null), `s3-recipe-image-store.ts` (4 wersje równolegle, `Cache-Control: immutable`, przy częściowym błędzie usuwa komplet; `DeleteObjects`), `recipe-image-processing.ts` (`sharp`: format po treści, `rotate()` wg EXIF, bez metadanych, miniatura `cover` + `attention`, WebP q80, skrót sha256 16 hex, limit pikseli). **Composition:** `image-storage.ts` (`s3Settings("WEB"|"ADMIN")` z env, błąd przy pierwszym użyciu; leniwy odczyt web), `admin-image-storage.ts` (leniwy magazyn admina). `sheriff.config.ts`: `core:infrastructure` → `core:presentation`. Zależności core: `@aws-sdk/client-s3`, `sharp`. `packages/core/CLAUDE.md`: akapit o zdjęciach. Sprawdzone: lint, typecheck, `format:check`; `sheriff verify` 4 wejścia; `sheriff export`: `core-web` bez `recipe-image-processing` i bez `sharp`. Skrypt `scratchpad (usunięty): step4-core.mts` (z `packages/core`: `../db/node_modules/.bin/tsx --env-file=../../.env <plik>`; Postgres + Garage z `pnpm db:up`) 29/29 na tymczasowym szkicu (usuwany na końcu, 0 plików po teście): JPEG 3000×2000 z orientacją 6 i GPS → 4 pliki 192×192 / 480×720 / 960×1440 / 1600×2400 WebP bez EXIF, `updatedAt` bez zmian, zapis formularza zachowuje zdjęcie, to samo zdjęcie → ten sam adres, podmiana PNG 800×600 usuwa stare pliki i nie powiększa (960w = 800 px), błędy: pusty, HEIC, > 10 MB, śmieci, GIF jako JPEG, 64 Mpx — bez zmian i bez sierot; `changeImage` z nieaktualnym `from` → `ConflictError`; odczyt `../` i braku → null; usunięcie (2×), archiwalny: odmowa set i remove bez nowych plików; usunięcie szkicu usuwa pliki.
- [x] 5. **Route Handler `/zdjecia/[plik]`** w web i adminie. Weryfikacja: curl (200 `image/webp` z nagłówkiem cache dla każdego wariantu, 404 dla braku, 404 dla złej nazwy i nieznanego rozmiaru).
      Zrobione (2026-12-04): `apps/web/src/app/zdjecia/[plik]/route.ts` (`getWebCore().recipes.image.read`) i `apps/admin/src/app/zdjecia/[plik]/route.ts` (`getAdminCore()`), `RouteContext<"/zdjecia/[plik]">`; 200: bajty, `Content-Type` z S3, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`; brak pliku, nazwa spoza schematu i `ZodError` (np. > 200 znaków) → 404 `no-store`. Bez `generateStaticParams`, więc przy Cache Components działa przy żądaniu (docs `15-route-handlers.md`). `docs/architecture.md` (Przepływ danych). Sprawdzone: lint, typecheck; `pnpm dev` + szkic ze zdjęciem 2000×1500 z use case'a (`scratchpad (usunięty): step5-fixture.mts create|delete <id>`), curl na 7410 i 7411 (po 9 adresów): 4 wersje → 200 `image/webp` 1600×1200, 192×192, 480×360, 960×720 z nagłówkiem immutable i nosniff; brak, `.png`, `_1600w`, `..%2Fetc%2Fpasswd`, nazwa 250 znaków → 404 `no-store`; po usunięciu szkicu → 404; log dev bez błędów.
- [x] 6. **`@sano/ui`:** `RecipeImagePlaceholder` (SVG, wersja z napisem „Brak zdjęcia” i bez) i `RecipeImage` (`next/image` z loaderem wariantów, miniatura lub 4:3, grafika zastępcza przy braku adresu). Weryfikacja: strona `/komponenty` w adminie, zrzut.
      Zrobione (2026-12-04): **zmiana względem P3:** zamiast `next/image` z `loader` zwykły `<img srcSet>` (funkcji `loader` nie da się przekazać z Server Component do klienckiego `next/image`; `loaderFile` byłby globalny; optymalizator i tak niepotrzebny, bo wersje są gotowe). `@sano/core/format`: `recipeImageSources(url, "thumb" | "full")` → `{ src, srcSet? }` (thumb: `_192x192`; full: `src` 960, `srcSet` 480w/960w/1600w; obcy adres bez zmian), zamiast `recipeImageSrcForWidth` (usunięte, nieużywane). `packages/ui/src/recipe-photo.tsx`: `RecipePhoto` (`size` `full` 4:3 `rounded-sheet` / `thumb` `size-16` `rounded-control`, `border-line`, `bg-ink-soft`, `object-cover`, `width`/`height`, `loading` lazy albo `priority` → eager + `fetchPriority="high"`, `alt` tylko dla full; miniatura ozdobna) i `PlateIllustration` (SVG liniowe w `currentColor`: talerz, widelec, nóż, listek w `text-margin`; bez kratki, bo `notebook-grid` tylko w nagłówkach); full bez zdjęcia: ilustracja + „Brak zdjęcia”, thumb bez zdjęcia: sama ilustracja `aria-hidden`. Jedno `eslint-disable-next-line @next/next/no-img-element` z uzasadnieniem. Admin `/komponenty`: `features/ui-showcase/photo-showcase.tsx` (zdjęcie jako SVG w `data:`). ADR 008 pkt 5 i alternatywy, `packages/ui/CLAUDE.md`. Sprawdzone: lint, typecheck; `step6-sources.mts` 4/4; Playwright (`scratchpad (usunięty): step6-shot.mjs`, playwright-core 1.61 z `~/.npm/_npx/420ff84f11983ee5`) 1280 i 390 px: full 482×361 / 356×267 (4:3), thumb 62×62 (+ obramowanie), alt, `aria-hidden` ×3, napis „Brak zdjęcia”, konsola czysta; zrzuty `step6-desktop.png`, `step6-mobile.png`; `web-design-guidelines`: dopisane `width`/`height` w `<img>`.
- [x] 7. **Admin UI:** formularz „Zdjęcie” na stronie edycji (podgląd, wybór pliku, Zapisz / Usuń z potwierdzeniem, błędy przy polu, stan wysyłania), miniatura w tabeli przepisów. Weryfikacja: Playwright 1280 px (upload, podmiana, usunięcie, za duży plik, zły typ, archiwalny bez edycji), zrzuty.
      Zrobione (2026-12-09): **Core:** `RecipeEditDto.imageUrl` (mapowanie w `admin-recipes.ts`), eksport `RECIPE_IMAGE_MAX_BYTES` i `RECIPE_IMAGE_INPUT_TYPES` z `@sano/core`. **Admin:** `changeRecipeImageAction(recipeId, prev, formData)` w `features/recipes/actions.ts` (`op` `save` z plikiem `image` → `recipes.image.set`, `remove` → `recipes.image.remove`; `refresh()`; „Zapisano zdjęcie.” / „Usunięto zdjęcie.”). `features/recipes/recipe-image-form.tsx` (kliencki): sekcja „Zdjęcie” pod formularzem przepisu (osobny formularz, zapis od razu); podgląd 4:3 przez `RecipePhoto` (obecne zdjęcie z `recipeImageSources(…, "full")`, `sizes="20rem"`, albo wybrany plik przez `URL.createObjectURL` z podpisem „Podgląd, jeszcze niezapisane”); pole pliku z `accept`, podpowiedzią i błędem (`aria-describedby`, `role="alert"`); kontrola typu i rozmiaru w przeglądarce przed wysłaniem (plik > 11 MB odbiłby się od limitu Server Action, zanim dojdzie do use case'a), ostatecznie sprawdza use case; błąd z serwera chowany po wyborze nowego pliku; po zapisie `key` czyści wybór; przycisk „Zapisz zdjęcie” / „Zmień zdjęcie” / „Wysyłanie…”; „Usuń zdjęcie…” przez `Confirm` (tylko gdy jest zdjęcie). Limity przez `RECIPE_IMAGE_LIMITS` w `form-limits.ts`. `recipe-page.tsx`: formularz tylko przy `can.edit`; archiwalny pokazuje `RecipePhoto` (podgląd, bez edycji); nowy przepis: „Zdjęcie dodasz po zapisaniu szkicu.”. `recipe-table.tsx`: miniatura `RecipePhoto size="thumb"` przed nazwą (grafika zastępcza bez zdjęcia). Sprawdzone: `pnpm lint`, `pnpm typecheck`, `format:check`; `next build` admina; Playwright 1280 px na `next start` (`step7/shot.mjs`, 22/22): bez pliku, GIF, 12 MB → błędy w przeglądarce; tekst jako JPEG → błąd z serwera „Plik nie jest poprawnym zdjęciem JPEG, PNG ani WebP” przy polu; podgląd przed zapisem; zapis → adres `_960w.webp`, obraz wczytany, pole wyczyszczone; podmiana na PNG → nowy adres, stary plik 404; usunięcie z potwierdzeniem → „Brak zdjęcia”, plik 404; tabela: miniatura `_192x192.webp` wczytana, przepis bez zdjęcia z grafiką; archiwalny bez pola pliku, z „Brak zdjęcia”; konsola czysta. Zrzuty `step7/1-empty.png` … `6-archived.png`. Dane testowe usunięte.
- [x] 8. **Web UI (`RecipePhoto` + `recipeImageSources`):** zdjęcie lub „Brak zdjęcia” na ekranie przepisu (`priority`, `sizes="(max-width: 640px) 100vw, 640px"`), miniatury na liście wyboru przepisu i na karcie posiłku. Weryfikacja: Playwright 390 px (z i bez zdjęcia, w Network właściwy wariant, bez przesunięć układu, czysta konsola), zrzuty.
      Zrobione (2026-12-09): `features/recipes/recipe-details.tsx`: `RecipePhoto size="full"` na górze `main`, nad faktami, `priority`, `alt` „Zdjęcie: <nazwa>”, `sizes="(min-width: 28rem) 26rem, calc(100vw - 2rem)"` (rzeczywista szerokość `max-w-md` minus odstępy, zamiast `640px` z planu). `features/recipe-choice/recipe-choice.tsx` i `features/day-plan/meal-card.tsx`: miniatura przed nazwą przepisu jako link do przepisu z `tabIndex={-1}` i `aria-hidden` (dla myszy i dotyku; klawiatura i czytnik mają „Zobacz przepis” / link z nazwą); na karcie posiłku makro zostaje pod spodem na pełnej szerokości, pominięty posiłek ma miniaturę w `grayscale`; pusty posiłek bez miniatury. Sprawdzone: `pnpm lint`, `pnpm typecheck`, `format:check`; `pnpm dev` + Playwright 390 px, DPR 2 (`step8/shot.mjs`, 17/17; zdjęcie testowe na Owsiance przez `set-image.mts`, potem usunięte): ekran przepisu z `alt`, `eager` + `fetchpriority=high`, pobrany tylko `_960w.webp`, kadr 356×267 (4:3), CLS 0; przepis bez zdjęcia z „Brak zdjęcia”; wybór przepisu: miniatura `_192x192.webp` wczytana, link miniatury poza tabulacją, przepis bez zdjęcia z grafiką; plan dnia: miniatura śniadania, obiad (Bulgur bez zdjęcia) z grafiką zastępczą, puste posiłki bez miniatury, CLS 0; konsola czysta. Zrzuty `step8/1-recipe.png`, `2-recipe-empty.png`, `3-choice.png`, `4-plan.png`. Uwaga: test wybrał w planie profilu „Domowy” na 2026-12-09 Owsiankę (śniadanie) i Bulgur (obiad).
- [x] 9. **Docker end-to-end:** `pnpm docker:up`, upload w adminie, odczyt w web, restart kontenerów bez utraty plików, `sharp` działa w obrazie standalone admina, a web go nie potrzebuje.
      Zrobione (2026-12-09, bez zmian w kodzie): `pnpm docker:up` (exit 0; `garage-init` i `migrate` Exited 0, `web` i `admin` Up; obrazy `sano-web` 398 MB, `sano-admin` 401 MB). Zdjęcia wgrane wcześniej z dev: web w Dockerze serwuje wersje 480w/960w/pełną (200 `image/webp`). Playwright (`step9/upload.mjs <plik>`): podmiana zdjęcia bulguru na przyciętą wersję w adminie w kontenerze (czyli `sharp` działa w standalone) → web od razu pokazuje nowy adres, obraz wczytany, stary plik 404, konsola czysta. `docker compose restart postgres garage web admin` → wszystkie 4 wersje 200 w obu aplikacjach, `Cache-Control: public, max-age=31536000, immutable`, `nosniff`. Oryginalne zdjęcie bulguru przywrócone przez admina w kontenerze. Logi `web`/`admin` bez błędów. **`sharp` w obrazie web:** pliki są (`node_modules/.pnpm/sharp@0.35.6…`, `@img/sharp-linux-x64`), bo `next` ma `sharp` w zależnościach (optymalizator obrazów), a śledzenie standalone bierze je też przez core; skompilowany serwer web nie odwołuje się ani do `sharp`, ani do `recipe-image-processing` (0 trafień w `.next/server/chunks`), admin tak. Web go więc nie ładuje; wycięcie plików z obrazu (`outputFileTracingExcludes`) to tylko oszczędność miejsca, nie robione.
- [x] 10. **Changesety** (`--minor @sano/admin`, `--minor @sano/web`), lint, typecheck, format, `next build` obu aplikacji, `/review`, poprawki, commit, `/opisy` (`docs/learning/konteksty/przepisy.md`, `konteksty/planowanie.md`, `decyzje.md`, `przekrojowe/interfejs.md`, `przekrojowe/wydania.md`).
      Zrobione (2026-12-09, commit c4b34e5, potem `/opisy` i ten wpis): changesety `.changeset/silver-onions-beg.md` (admin, minor) i `.changeset/itchy-places-press.md` (web, minor). `/review` (reviewer): 2 błędy, 9 ryzyk, 6 uwag stylu. Użytkownik rozważał rezygnację z S3 na rzecz plików na serwerze, ale wybrał zostanie przy Garage; optymalizacja przechowywania na później (dług techniczny). **Poprawione:** B1 nazwa pliku z losowym identyfikatorem wgrania (`randomBytes`, 16 hex, `RECIPE_IMAGE_UPLOAD_ID_LENGTH`) zamiast skrótu treści, więc sprzątanie (błąd zapisu, konflikt, podmiana) usuwa tylko pliki danego wgrania; `SetRecipeImage` bez warunków „to samo zdjęcie”. B2 `storage-env.sh` dopisuje brakującą nową linię na końcu `.env`. R1 obróbka: jedno dekodowanie oryginału do 1600 px w surowych pikselach, mniejsze wersje z niego. R2 `console.error` przed „Plik nie jest poprawnym zdjęciem”. R3 `init.sh`: `DenyBucketKey` odbiera zbędne uprawnienia (web: zapis, oba: właściciel). R4 opis w `init.sh` i ADR 008 (zmiana sekretu = nowe ID klucza). R5 nowy `.env` z prawami 600. R6 `db:up` z `docker compose wait garage-init`. R8 komentarze przy `RECIPE_IMAGE_PATH` i trasach. S1 `formatMegabytes` / `formatMegapixels` w `@sano/core/format` (twarda spacja) w use case'ie, obróbce i formularzu admina. S2 `Recipe.assertImageChangeable()` w domenie. S3 `validImageUrl` i limit adresu w `domain/recipes/recipe-image.ts`. S5 `json_id` w `init.sh` bierze pierwsze `"id"` (pola w osobnych liniach). S6 `RECIPE_IMAGE_CACHE_CONTROL` w `@sano/core/format` (magazyn i oba Route Handlery). ADR 008 (nazwy, jedno dekodowanie, sekrety, `srcSet`). **Na później** (Dług techniczny): R7 `srcSet`, R9 sprzątanie sierot, S4 szerokości wersji w domenie, wycięcie `sharp` z obrazu web, optymalizacja przechowywania. Sprawdzone: `pnpm lint`, `pnpm typecheck`, `format:check`, `pnpm build`; `storage-env.sh` na kopii (plik bez nowej linii → osobna linia, drugi raz bez zmian, nowy plik 600); `pnpm db:up` (init exit 0, czeka); uprawnienia: admin put/delete OK, web get OK, web put/delete AccessDenied; skrypt `step10-core.mts` 10/10 (to samo zdjęcie drugi raz → nowa nazwa, stare pliki usunięte; dwa równoległe wgrania → jedno OK, drugie ConflictError, pliki przepisu są; wymiary 192/480×640/960×1280/1600×2133 z pionowego; komunikaty „10 MB” / „50 Mpx” z twardą spacją; śmieci → błąd pola + log; zdjęcie bez zmian po błędach); w buckecie po 4 pliki na przepis, bez sierot; Playwright admin `step7/shot.mjs` 22/22 na dev; nagłówki `/zdjecia/*` w web i adminie; `pnpm docker:up` + `step9/upload.mjs` (podmiana i powrót zdjęcia bulguru w kontenerach), logi bez błędów.

## Pliki

- `packages/domain/src/recipes/recipe.ts` (+ stałe, eksport w `index.ts`)
- `packages/core/src/application/recipes/` (port, use case'y, rejestracja w module i fasadach), `packages/core/src/infrastructure/storage/` (S3, `sharp`), `packages/core/src/format` (adresy wariantów, walidacja nazwy), `packages/core/package.json` (`@aws-sdk/client-s3`, `sharp`)
- `packages/ui` (`RecipeImage`, `RecipeImagePlaceholder`, eksporty)
- `apps/admin/src/app/zdjecia/[plik]/route.ts`, `apps/web/src/app/zdjecia/[plik]/route.ts`
- `apps/admin/src/features/recipes/` (formularz zdjęcia, akcje, `recipe-page.tsx`, `recipe-table.tsx`), `apps/admin/src/app/komponenty`
- `apps/web/src/features/recipes/recipe-details.tsx`, `apps/web/src/features/recipe-choice/recipe-choice.tsx`, `apps/web/src/features/day-plan/meal-card.tsx`
- `apps/admin/next.config.ts`, `docker-compose.yml`, `docker/garage/garage.toml` + skrypt `garage-init`, `Dockerfile`, `package.json` (`db:up`), `.env.example`
- `docs/decisions/008-recipe-images.md`, `docs/decisions/002-docker-deployment.md`, `docs/architecture.md`, `apps/admin/CLAUDE.md`, `apps/web/CLAUDE.md`, `packages/core/CLAUDE.md`
- `.changeset/*.md`, `tasks/todo.md`

## Ryzyka

- **Garage nie jest w pełni zgodny z S3** (brak m.in. Object Lock i części polityk bucketów). Używamy tylko `PutObject`, `GetObject` i `DeleteObject(s)`, które Garage obsługuje. SDK AWS wymaga `forcePathStyle: true` i regionu z `garage.toml`.
- **Inicjalizacja Garage** wymaga kroków przez CLI (`layout assign/apply`, `bucket create`, `key create/import`, `bucket allow`). Skrypt init musi być idempotentny i importować klucze z `.env`, a nie generować je przy każdym starcie.
- **Plik i baza nie są w jednej transakcji.** Kolejność: nowe warianty → zapis przepisu → usunięcie starych. Przy awarii zostają najwyżej osierocone pliki, nigdy przepis bez pliku. Sprzątanie sierot później (dług techniczny). `pnpm db:seed` czyści bazę, ale nie bucket.
- **`sharp` w obrazie standalone admina:** natywna biblioteka musi trafić do `.next/standalone`. Web nie może jej ciągnąć przez wspólny core, dlatego obróbka jest w module ładowanym tylko przez fasadę admina. Sprawdzić w kontenerze.
- **Limit 11 MB na Server Action** w adminie jest globalny; admin jest tylko w VPN.
- **Kopia zapasowa:** dane w dwóch miejscach (baza + bucket). ADR 008 musi to opisać.
- **HEIC z iPhone'a:** gotowy `sharp` nie dekoduje HEIC. iOS przy wyborze z galerii zwykle wysyła JPEG; jeśli nie, komunikat „nieobsługiwany format”.
- **Proxy przez Next:** każdy obraz idzie przez Route Handler. Przy `immutable` przeglądarka pobiera wariant raz; przy jednym użytkowniku w VPN obciążenie pomijalne.

## Weryfikacja

Skrypty domeny i core w scratchpadzie (na dev MinIO), curl na Route Handlerach, Playwright 1280 px (admin) i 390 px (web) ze zrzutami, `pnpm docker:up` z uploadem i restartem, lint, typecheck, format, `next build`.

## Pytania (nowe, 2026-12-04)

## Pytania z 2026-12-04 (odpowiedzi w „Odpowiedzi” wyżej)

- N1. **Obraz MinIO:** przed krokiem 3 sprawdzę, czy jest utrzymywany obraz. Jeśli nie ma, co wybierasz: ostatni opublikowany obraz MinIO przypięty do wersji (rekomendacja na MVP w VPN) czy inny serwer S3 (Garage)?
- N2. **Warianty:** `thumb` 192 px (kwadrat), `480`, `960`, `1600`, wszystkie generowane przy uploadzie. Pasuje?
- N3. **Kolumna:** przy wariantach `imageUrl` nie jest już adresem, tylko kluczem zdjęcia. Rekomendacja: migracja zmieniająca nazwę na `imageKey`, a adresy buduje core. Alternatywa: klucz w `imageUrl` bez migracji (myląca nazwa). Którą wybierasz? (zmiana schematu wymaga Twojej zgody)
- N4. **Ekran przepisu bez zdjęcia:** bez grafiki (rekomendacja: fakty zostają na górze) czy grafika zastępcza 4:3 jak na listach?

---

# Zakończone: admin — ostrzeżenie kcal produktu na żywo w formularzu (2026-12-03, commity 6aed5e5, deff415)

## Cel

Ostrzeżenie „kalorie nie zgadzają się z makroskładnikami” pojawia się i znika w trakcie wpisywania wartości w formularzu produktu (nowy produkt i edycja szkicu), a nie dopiero po zapisie na górze strony produktu. Liczy domena (`checkKcalConsistency`) przez klienckie wejście `@sano/core/preview`, tak jak makro na porcję i kcal zamienników w przepisie (lekcja UI „wartości liczone z pól pokazuj na żywo”).

## Stan dziś

- Reguła: `packages/domain/src/catalog/kcal-consistency.ts` (`checkKcalConsistency`, 4/9/4, `MIN_KCAL_DIFFERENCE = 10`, próg jako ułamek).
- Serwer: `toProductDetailsDto` (`packages/core/src/application/catalog/product-dto-mapping.ts`) liczy `kcalCheck: KcalCheckDto` z zapisanych wartości i progu z ustawień.
- UI: `KcalWarning` w `apps/admin/src/features/products/product-details.tsx` nad formularzem, z zapisanych danych. Formularz nowego produktu (`new-product-form.tsx`) ostrzeżenia nie ma wcale, a nie zna progu.
- Wzorzec: `previewSubstituteKcal` w `packages/core/src/preview.ts` + `SubstituteKcalWarning` w `ingredients-editor.tsx` (próg przychodzi propsem z serwera).

## Plan

- [x] 1. **Core, podgląd:** w `@sano/core/preview` funkcja `previewProductKcal(fields: { kcal, protein, fat, carbs: string }, tolerancePercent: number): KcalCheckDto | null`. Tekst z pól przez `parseDecimal`; `null`, gdy któreś pole jest puste albo niepoprawne (ujemne, nie liczba), bo wtedy błąd pokaże walidacja przy zapisie. Mapowanie wyniku domeny na `KcalCheckDto` (`Infinity` → `null`) wydzielone do jednej funkcji (`toKcalCheckDto`) używanej i przez podgląd, i przez `toProductDetailsDto`, żeby nie było dwóch kopii.
      Weryfikacja: skrypt w scratchpadzie (zgodne kcal; niezgodne powyżej progu; różnica < 10 kcal przy dużym %; wyliczone 0 kcal → `deviation: null`; przecinek „2,5”; puste i ujemne pole → `null`; wynik podglądu = `kcalCheck` z DTO dla tych samych liczb).
      Zrobione (2026-12-03): `toKcalCheckDto` w nowym `packages/core/src/application/catalog/kcal-check-dto.ts` (tylko typy z domeny), używa go `toProductDetailsDto` i `previewProductKcal`. Skrypt `/tmp/claude-1000/-home-muraii-Private-sano/f2f6cb13-67e1-49b6-8a82-250cfbbccaa9/scratchpad/product-kcal-preview.mts` (uruchom z `packages/core`: `../db/node_modules/.bin/tsx <plik>`): 12/12, w tym podgląd = `kcalCheck` z DTO serwera. Lint, typecheck, format czyste.
- [x] 2. **Admin, komponent ostrzeżenia:** `KcalWarning` przeniesiony do osobnego pliku `features/products/kcal-warning.tsx` jako czysty komponent prezentacyjny (bez hooków, więc działa i w kliencie, i na serwerze): przyjmuje `check: KcalCheckDto | null` i wpisane kcal. Treść jak dziś; `role="status"`, żeby czytnik ekranu ogłaszał pojawienie się ostrzeżenia.
- [x] 3. **Admin, formularz:** `ProductForm` dostaje prop `kcalTolerancePercent`; `ProductFields` liczy `previewProductKcal(macros, kcalTolerancePercent)` przy każdym renderze i pokazuje ostrzeżenie pod siatką „Wartości odżywcze na 100 g”. Próg: na stronie szkicu z `product.kcalCheck.tolerancePercent`, w nowym produkcie z `getAdminCore().settings.get.execute()` w `NewProductForm` (równolegle ze słownikiem miar).
- [x] 4. **Admin, strona produktu:** ostrzeżenie nad formularzem znika dla szkicu (pokazuje je formularz). Opublikowany i archiwalny (tylko do odczytu) dalej pokazują je z `kcalCheck`, tym samym komponentem, przy wartościach odżywczych. Komentarz w `actions.ts` („ostrzeżenie kcal liczy się od nowa”) poprawiony.
      Zrobione 2–4 (2026-12-03): `apps/admin/src/features/products/kcal-warning.tsx` (bez hooków, `role="status"`, prop `settingsLink`: w formularzu sam próg „(z ustawień)”, w widoku tylko do odczytu link); `ProductForm` ma prop `kcalTolerancePercent` i liczy `previewProductKcal(macros, …)` pod polami wartości odżywczych; `NewProductForm` czyta próg z `settings.get` równolegle ze słownikiem miar; `product-details.tsx`: ostrzeżenie nad formularzem usunięte, w widoku tylko do odczytu pod wartościami odżywczymi. Weryfikacja: Playwright 1280 px `/tmp/claude-1000/-home-muraii-Private-sano/f2f6cb13-67e1-49b6-8a82-250cfbbccaa9/scratchpad/admin-kcal-live.mjs` (uruchom z `packages/core`: `node <plik> <scratchpad>`), 3 przebiegi po 15/15: nowy produkt (pojawia się bez zapisu, znika po poprawie, puste i tekstowe pole → brak), szkic (jedno ostrzeżenie, znika bez zapisu, po błędzie walidacji liczone z pól i pola zostają), opublikowany (z zapisanych, z linkiem), konsola czysta. Produkt testowy tworzony w UI, na chwilę przestawiany w bazie na PUBLISHED i usuwany na końcu (`test-product-status.mts`, `cleanup-test-products.mts`). Lint, typecheck, format czyste.
- [x] 5. **Changeset i dokumentacja:** `pnpm changeset add --minor @sano/admin -m "Ostrzeżenie o niezgodnych kaloriach produktu pojawia się już podczas wpisywania wartości."`; pozycja w kolejce odhaczona; `apps/admin/CLAUDE.md`, jeśli opisuje ostrzeżenie „po zapisie”.
      Zrobione (2026-12-03): `.changeset/thick-weeks-check.md` (`@sano/admin` minor); zdanie o podglądzie w `docs/architecture.md` (kontrola kcal); reguła „na żywo, bez linków w formularzu” w `apps/admin/CLAUDE.md`. Pozycja w kolejce odhaczona.
- [x] 6. **Weryfikacja całości:** lint, typecheck, format; Playwright 1280 px na `pnpm dev`: nowy produkt (wpisanie niezgodnych kcal → ostrzeżenie bez zapisu, poprawa → znika, puste pole → brak), szkic (to samo, plus po błędzie walidacji ostrzeżenie zgodne z polami), opublikowany produkt z niezgodnymi kcal (ostrzeżenie zostaje), konsola bez błędów; zrzuty.
      Zrobione w kroku 2–4 (Playwright 3×15/15, zrzuty `admin-kcal-new.png`, `admin-kcal-draft-error.png`, `admin-kcal-published.png` w scratchpadzie).
- [x] 7. `/review`, poprawki, potem `/opisy` (opisy: commit deff415).
      Review i poprawki zrobione (2026-12-03), wszystkie wg rekomendacji: R1 reguła w `apps/admin/CLAUDE.md` zawężona do „nie dodawaj nowych linków”, istniejące linki (`/miary`, `/grupy`, `/produkty`) w długu technicznym; R2 regiony ogłaszane `p.sr-only[role=status]` stale w DOM, tylko z tytułem, w `KcalWarning` (`variant: "live" | "saved"`) i w `SubstituteKcalWarning`; R4 domena wystawia `isPlausiblePer100g` (wspólne z `assertPlausiblePer100g`), podgląd nie ostrzega ponad limity; R5 `validTolerance` w obu podglądach; S1 `KcalCheckDto.enteredKcal`; S2 jeden `fieldNumber`; S3 `finiteOrNull`; S4 w długu technicznym (po MVP); S5–S8 poprawione. R3 (`docs/learning` „po zapisie”) do `/opisy`. Weryfikacja: `product-kcal-preview.mts` 24/24, Playwright `admin-kcal-live.mjs` 2×22/22 (w tym regiony, kcal > 900, przepis z zamiennikiem), lint, typecheck, format, `next build` admina.

## Pliki

- `packages/core/src/preview.ts`: `previewProductKcal`
- `packages/core/src/application/catalog/product-dto-mapping.ts` (albo nowy plik obok): `toKcalCheckDto`
- `apps/admin/src/features/products/kcal-warning.tsx` (nowy)
- `apps/admin/src/features/products/product-form.tsx`, `product-details.tsx`, `new-product-form.tsx`, `actions.ts`
- `.changeset/*.md`, `tasks/todo.md`, ewentualnie `apps/admin/CLAUDE.md`

## Ryzyka

- `@sano/core/preview` trafia do bundla klienta: nowy import nie może wciągnąć `server-only` ani Prismy. `toKcalCheckDto` musi więc leżeć w pliku importującym tylko domenę i typy (dziś `product-dto-mapping.ts` tak ma, sprawdzić przy budowie `next build` admina).
- Rozjazd z serwerem: podgląd parsuje tekst inaczej niż use case zapisu? Oba używają `parseDecimal`, ale use case może mieć inne granice (np. maksimum). Podgląd tylko ostrzega, zapis i tak waliduje.
- Link „zmienisz go w ustawieniach” w formularzu wyprowadza ze strony i gubi niezapisane pola (pytanie 2).

## Pytania

1. Ostrzeżenie w formularzu: pod polami wartości odżywczych (propozycja), czy jak dziś na górze strony?
2. Link do ustawień w ostrzeżeniu wewnątrz formularza: propozycja — w formularzu sam tekst „próg z ustawień: 15%” bez linku (żeby nie zgubić wpisanych danych), a link zostaje w widoku tylko do odczytu. Czy zostawić link wszędzie?
3. Changeset `minor` (nowe zachowanie) czy `patch` (drobna zmiana)? Propozycja: `minor`.

---

# Zakończone: osobne wersjonowanie web i admin (Changesets, ADR 006, 2026-12-03)

Status: **zakończone** (2026-12-03): kroki 1–6 zrobione, zacommitowane, tagi `@sano/web@0.1.0` i `@sano/admin@0.1.0` postawione przez `pnpm release:tag`.

## Ustalenia z pracy (przeniesione do ADR 006 i `docs/conventions.md`)

- Ustalenia:
  - changeset wymieniający tylko `@sano/core` (lub inny `packages/*`) przechodzi bez błędu, ale niczego nie wydaje → wpis zawsze wskazuje aplikację(e);
  - `pnpm release:status` kończy się kodem 1, gdy `apps/*` mają zmiany względem `master` bez changesetu (to przypomnienie, nie błąd); zmiana bez wydania → `pnpm changeset add --empty` (tak podpowiada sam `status`);
  - `changeset init` jest interaktywny; `changeset add` ma tryb bez pytań (`pnpm changeset add --minor @sano/web -m "…"`, odrzuca `packages/*`) i tego używa agent (ustalone w review 2026-12-03);
  - `@changesets/cli` 3.1.0, config wg `schema.json` z `@changesets/config` 4.1.0, `format: "prettier"`, więc wygenerowany `CHANGELOG.md` przechodzi `format:check`;
  - admin pokazuje wersję w górnym pasku (nawigacja jest u góry), nie w stopce;
  - obraz Dockera z wersją tylko przez `pnpm docker:up`; zwykłe `docker compose up --build` daje etykietę `unknown`;
  - ~~zadanie B dostanie własny changeset~~ → B jest już w HEAD (`9c304ba`–`676a95e`), więc weszło do wpisu `0.1.0` (poprawka z review 2026-12-03).
- Przy okazji (2026-12-03, poza tym zadaniem): `CLAUDE.md` Workflow pkt 4 i 6 (stan w `todo.md` wystarcza po `/clear`); `.claude/agents/business-analyst.md` i `functional-analyst.md` dostały `model: sonnet` (decyzja użytkownika po `/usage`).

Odpowiedzi użytkownika (2026-12-02): P1 Changesets, P2 start od `0.1.0`, P3 admin w stopce nawigacji i web na `/profil`, P4 etykieta wersji w obrazie Dockera tak.

## Cel

`@sano/web` i `@sano/admin` mają niezależne wersje (SemVer), z których da się w przyszłości wygenerować `CHANGELOG.md` dla każdej aplikacji osobno. Wersja jest widoczna w działającej aplikacji i w obrazie Dockera, żeby było wiadomo, co jest wdrożone.

## Stan dziś

- Obie aplikacje mają w `package.json` `"version": "0.1.0"`, nigdzie nieużywane. Brak tagów git i zdalnego repo (tylko lokalnie).
- Commity: Conventional Commits ze scope'ami (`feat(web)`, `feat(admin)`, `feat(core)`, `feat:` bez scope'u).
- Pakiety `packages/*` są wewnętrzne: zmiana w `core`/`domain`/`ui` może zmienić obie aplikacje.

## Propozycja: Changesets (`@changesets/cli`)

- Przy zmianie widocznej dla użytkownika dodajemy plik `.changeset/<nazwa>.md`: które aplikacje (`@sano/web: minor`, `@sano/admin: patch`) i jedno zdanie po polsku dla changelogu.
- „Wydanie” to `pnpm release:version` (`changeset version`): podbija wersje w `apps/*/package.json` i dopisuje wpisy do `apps/web/CHANGELOG.md` i `apps/admin/CHANGELOG.md`. Potem `pnpm release:tag` (`changeset tag`) tworzy tagi `@sano/web@0.2.0`, `@sano/admin@0.1.1`.
- Pakiety `packages/*` ignorowane w wersjonowaniu (`ignore` w configu): nie mają własnych wersji ani changelogów. Zmiana w `core` → changeset dla aplikacji, na które wpływa.
- Działa lokalnie, bez GitHuba. Nic nie publikuje do npm (pakiety są `private`).

Dlaczego nie samo generowanie z commitów (git-cliff, release-please): commity mają opisy po angielsku i techniczne, `feat:` bez scope'u lub `feat(core)` nie mówi, której aplikacji dotyczy, a release-please wymaga GitHuba. Changeset to świadomy, krótki wpis dla użytkownika.

## Plan

- [x] 1. Changesets: `pnpm add -Dw @changesets/cli`, `.changeset/config.json` (`privatePackages: { version: true, tag: true }`, `ignore: ["@sano/core", "@sano/domain", "@sano/db", "@sano/ui"]`, `baseBranch: "master"`, `commit: false`), skrypty w root `package.json`: `changeset`, `release:version`, `release:tag`. Weryfikacja: próbny changeset → `changeset status` pokazuje plan podbicia; plik usunięty przed końcem kroku. **Zrobione (2026-12-02):** `@changesets/cli` 3.1.0 (init jest interaktywny, config napisany ręcznie wg `schema.json`), `format: "prettier"`, dodatkowo `release:status`. Próbne `changeset version` podbiło tylko `apps/*`, `packages/*` bez zmian; changeset tylko z `@sano/core` jest po cichu pomijany (do opisania w konwencjach).
- [x] 2. Wersja startowa: obie aplikacje zostają na `0.1.0`, tagi `@sano/web@0.1.0` i `@sano/admin@0.1.0` na bieżącym commicie dopiero przy pierwszym commicie z tą zmianą (na prośbę). Początkowe `CHANGELOG.md` z wpisem „0.1.0: stan wyjściowy MVP” (krótka lista głównych funkcji). **Zrobione (2026-12-02):** stan z HEAD; po review (2026-12-03) wpis web uzupełniony o zadanie B (stany posiłku, 1 porcja, zjedzone na tle celu), bo B było już zacommitowane. Próba: `changeset version` dopisuje nową wersję nad `0.1.0`.
- [x] 3. Wersja w aplikacji: `next.config.ts` w każdej aplikacji czyta `version` z własnego `package.json` i wystawia `env.APP_VERSION` (inline w buildzie, bez czytania pliku w runtime). Wyświetlenie dyskretne: admin w stopce nawigacji, web na stronie `/profil` (stopka „Sano 0.1.0”). Weryfikacja: lint, typecheck, strony w `pnpm dev`. **Zrobione (2026-12-03):** `features/app-version/app-version.ts` w obu aplikacjach (`APP_VERSION`; `dev` to tylko zapas, `env` ustawia wersję także w `pnpm dev`). Admin: wersja w górnym pasku przy „panel admina” (`text-paper/70`, `sr-only` „wersja”), web: stopka „Sano v0.1.0” na `/profil` poza `Suspense`. Lint i typecheck OK, curl pokazuje `v0.1.0` na `localhost:7411/` i `localhost:7410/profil`.
- [x] 4. Docker: etykieta OCI `org.opencontainers.image.version` w obrazie `app`. **Zrobione (2026-12-03):** `scripts/docker-up.sh` (`pnpm docker:up`) ustawia `WEB_VERSION`/`ADMIN_VERSION` z `package.json`, compose przekazuje je jako `APP_VERSION` (domyślnie `unknown`), Dockerfile w etapie `build` przerywa build przy niezgodności z `package.json`, a w etapie `app` ustawia etykiety `title` i `version`. Weryfikacja: `WEB_VERSION=9.9.9` → build przerwany z komunikatem; poprawny build → `docker inspect`: `sano-web 0.1.0`, `sano-admin 0.1.0`. Bez `up`, bo porty 7410/7411 zajmuje `pnpm dev`.
- [x] 5. Dokumentacja. **Zrobione (2026-12-03):** ADR `006-app-versioning.md`; `docs/conventions.md` sekcja „Wersje i changelog” (wzór pliku, poziomy SemVer, wpis tylko na aplikację, `release:status`, wydanie, `docker:up`); `CLAUDE.md`: komendy `release:*` i Workflow pkt 7 (changeset), dalsze punkty przesunięte na 8–9; ADR 002: wzmianka o `pnpm docker:up`; `.changeset/README.md` zamiast domyślnego angielskiego tekstu: wskaźnik do konwencji i ADR. Weryfikacja: `prettier --check` zmienionych plików OK, cele linków istnieją, `release:status` kończy się kodem 1 (zgodnie z opisem: zmiany w `apps/*` bez changesetu). Otwarte: czy pokazanie wersji w UI dostaje własny changeset, czy wchodzi w `0.1.0`. `docs/learning/opis-biznesowy.md` odwołuje się do „Workflow pkt 7” (teraz 8–9) — poprawi `/opisy`.
      Pierwotny zakres:
  - ADR `docs/decisions/006-app-versioning.md` (szablon `000-template.md`): kontekst, decyzja Changesets, konsekwencje, alternatywy (git-cliff, release-please, jedna wspólna wersja);
  - `docs/conventions.md`, sekcja „Wersje i changelog”: kiedy changeset (SemVer niżej), wpis zawsze na aplikację, nie na `packages/*`, jak wydać (`release:version` → przegląd → commit → `release:tag`), `release:status` przed commitem, `docker:up`;
  - `CLAUDE.md`: Komendy (`pnpm changeset`, `release:*`) i punkt w Workflow „zmiana widoczna dla użytkownika → changeset”; `docs/decisions/002-docker-deployment.md`: wzmianka o `pnpm docker:up`;
  - weryfikacja: `pnpm format:check` dla zmienionych plików, linki między dokumentami.
- [x] 6. `/review`, potem `/opisy`. **Review zrobione (2026-12-03)**, poprawki przyjęte przez użytkownika:
  - błąd: `apps/web/CHANGELOG.md` 0.1.0 opisywał stan sprzed zadania B (porcje w planie) → przepisany pod HEAD;
  - Dockerfile: `ARG APP_VERSION` i sprawdzenie wersji przeniesione za `next build` (sprawdzone: 9.9.9 → błąd, przejście 0.1.0 → `unknown` bierze `next build` z cache);
  - konwencje/ADR 006/CLAUDE.md: zalecany `pnpm changeset add --minor @sano/web -m "…"` (sprawdzone: działa bez pytań, `@sano/core` odrzuca), changeset mieszany aplikacja + pakiet wywraca `release:status` (sprawdzone), czego `release:status` nie widzi, restart dev po wydaniu, domyślny format changelogu przyjęty świadomie (ADR), tagi 0.1.0 w ADR, neutralny przykład wpisu;
  - UI: w obu aplikacjach `sr-only` „wersja” + `aria-hidden` „v” (curl: `v0.1.0` na `/profil` i `/` admina), „na dole strony Profil” zamiast „stopka”;
  - drobne: komentarz o zapasie `dev`, kolejność importów w `apps/web/next.config.ts`, `@changesets/cli` przypięty na `3.1.0` (lockfile zaktualizowany), `docker:up` przez `bash`;
  - pominięte: wspólny odczyt wersji w obu `next.config.ts` (4 linie, akceptowalne).
    Weryfikacja: lint, typecheck, `format:check`, `bash -n` czyste. `/opisy` (2026-12-03): biznesowy (wartość, MVP, reguły „Wersjonowanie i wydania”, decyzja 11, wdrożenie, historia STAR 4, pytanie 16, odwołanie do Workflow pkt 8–9), funkcjonalny (UC-D1 wydanie wersji, mapa na kod, wymaganie niefunkcjonalne, pytania 22–25, ćwiczenie 9). Otwarte po opisach: czy serwer startuje przez `pnpm docker:up`; czy wymuszać changeset (hook / krok w `/review`).

## SemVer dla aplikacji (propozycja do `conventions.md`)

- `major`: zmiana, po której użytkownik musi coś zrobić inaczej lub traci dane/funkcję (przed 1.0 nie używamy, zostajemy na `0.x`).
- `minor`: nowa funkcja widoczna dla użytkownika.
- `patch`: poprawka błędu, drobna zmiana wyglądu.
- Refaktor bez zmiany zachowania: bez changesetu.

## Pliki

Zmienione (kroki 1–4): `package.json` (skrypty `changeset`, `release:status|version|tag`, `docker:up`), `pnpm-lock.yaml`, `.changeset/config.json`, `.changeset/README.md`, `apps/{web,admin}/CHANGELOG.md`, `apps/{web,admin}/next.config.ts`, `apps/{web,admin}/src/features/app-version/app-version.ts`, `apps/admin/src/app/layout.tsx`, `apps/web/src/app/profil/page.tsx`, `Dockerfile`, `docker-compose.yml`, `scripts/docker-up.sh`, `CLAUDE.md` (komenda Dockera).

Zmienione (krok 5): `docs/decisions/006-app-versioning.md` (nowy), `docs/conventions.md`, `CLAUDE.md`, `docs/decisions/002-docker-deployment.md`.

## Ryzyka

- ~~`changeset version` może podbić `packages/*`~~: sprawdzone, `ignore` działa, podbija tylko `apps/*`.
- ~~`format:check` po `release:version`~~: rozwiązane przez `format: "prettier"` w configu.
- Changeset to dyscyplina: łatwo zapomnieć. Łagodzenie: reguła w `CLAUDE.md`, `pnpm changeset status` przed commitem.

## Pytania (odpowiedzi 2026-12-02 w nagłówku)

- **P1.** Changesets (świadome wpisy po polsku) czy generowanie changelogu z commitów (git-cliff, wpisy techniczne po angielsku)? Proponuję Changesets.
- **P2.** Start od `0.1.0` dla obu i tagi dopiero przy commicie? Czy wersje od razu `1.0.0`?
- **P3.** Gdzie pokazać wersję: admin w stopce nawigacji, web na `/profil`? Czy nigdzie w UI (tylko `package.json` i tagi)?
- **P4.** Etykieta wersji w obrazie Dockera: dodać czy pominąć w MVP? Proponuję dodać, to mała zmiana.

---

# Zrobione: plan dnia bez porcji (zawsze 1 porcja na posiłek)

Decyzja użytkownika (2026-12-02): „w planie liczymy tylko 1 porcję, a zmiany porcji w przepisie służą tylko do policzenia, ile potrzebujemy rzeczy do przygotowania”. Wchodzi przed krokiem 4 planu B, bo zmienia podsumowanie dnia.

## Plan

- [x] 1. **Domena:** z `MealSlot` znika `servings`, z `DayPlan` metoda `changeServings`; `summarizeDay` liczy makro posiłku dla 1 porcji przepisu (`scaleRecipe(recipe, Servings.of(1))`). Zapisane dni z liczbą porcji większą niż 1 liczą się od teraz jako 1.
- [x] 2. **Core:** usunięty use case `ChangeMealServings` (`day.changeServings`) i pole `MealDto.servings`; kolumna `MealSlot.servings` usunięta migracją `20261202120000_drop_meal_slot_servings` (decyzja użytkownika 2026-12-02).
- [x] 3. **Web:** z karty posiłku znikają przyciski − N + (`meal-servings.tsx`, `changeServingsAction`, `maxServings`); makro 1 porcji jako `MacroFacts` bez nagłówka, kcal osobno (decyzja użytkownika, patrz „Przy okazji” niżej); link do przepisu `/przepisy/<id>?porcje=1`, a tam liczba porcji zmienia się jak dziś (bez zapisu w planie).
- [x] 4. **Dokumentacja:** `CLAUDE.md` (opis aplikacji), `docs/architecture.md` (MealSlot, przeliczanie), `apps/web/CLAUDE.md`, ADR 005 (dopisek o decyzji), krok 3 i P5 planu B.
- [x] 5. **Weryfikacja:** skrypt core (makro dnia = suma przepisów na 1 porcję, brak `changeServings` w fasadzie), poprawione skrypty regresji, które wołają `changeServings`, Playwright karty posiłku (bez porcji, link `?porcje=1`, zmiana porcji na ekranie przepisu nie rusza planu), lint, typecheck, format.

Przy okazji (uwagi użytkownika 2026-12-02): zjedzony i pominięty posiłek zwinięty z „Szczegóły” (`<details>`) na kcal i makro; na karcie kcal osobno i mniejsze makro (`MacroFacts`); Zmień / Pomiń / Zjedzony w jednej linii, rozciągnięte (`Button` `size: "fill"`) z ikonami (`SwapIcon`, `SkipIcon`, `CheckIcon` w `@sano/ui`).

Wynik (2026-12-02): migracja zastosowana, klient wygenerowany, dev zrestartowany; `meal-state-core` 28/28, regresja `meal-core` 28/28 i `step9-core` 33/33 (bez sprawdzeń porcji; „brak planów w bazie” pada tylko przez własny dzień użytkownika 1.12 w profilu „Domowy”), `review-fixes` 17/17; Playwright `web-meal-state.mjs` 24/24 (390 px: kcal osobno, 3 kolumny makro, bez − N +, Zmień / Pomiń / Zjedzony w jednej linii po 114 px bez ucięć, link `?porcje=1`, zwijanie i rozwijanie); lint, typecheck, format czyste. Nie testowane osobno: ekran przepisu z `?porcje=N` (bez zmian w kodzie, niczego nie zapisuje).

---

# Przekazanie do nowej sesji (2026-12-03): po planie dnia (B)

Stan: plan dnia B zakończony i zacommitowany (`9c304ba`, `c58b624`, `676a95e`), review poprawione, `/opisy` puszczone.

## Niezacommitowane z tej sesji

- ~~Opisy do `676a95e` i zmiany z sesji wersjonowania~~ → zacommitowane 2026-12-03 (osobne commity: wersjonowanie, opisy, agenci).

## Do zrobienia (małe)

- [x] (2026-12-03, poprawione) Rozbieżność z `/opisy`: krok 3 zadania „plan dnia bez porcji” zapowiada makro z nagłówkiem „Na 1 porcję”, a karta pokazuje `MacroFacts` bez nagłówka (decyzja użytkownika: mniejsze makro, kcal osobno) — poprawić opis w tym pliku.
- [x] (2026-12-03, przykład zmieniony na Zjedzony / Pomiń, datę, profil) Rozbieżność: `apps/web/CLAUDE.md` podaje „licznik porcji” jako przykład `"use client"`, a `servings-stepper.tsx` to linki z serwera — zmienić przykład.
- [x] (2026-12-03, komentarz opisuje archiwalne i ręczne usunięcie) Komentarz w `packages/core/src/application/meal-planning/day-plan.ts` (`loadRecipesFor`) o „przepisie usuniętym (szkic) po wyborze”: nieosiągalne bez ręcznej zmiany w bazie, poprawić.
- [x] Decyzja 2026-12-03: `ChangeMealState` zostaje z `ConflictError` (jedno zbędne ponowienie w `changeDay` jest akceptowalne).
- [x] Decyzja 2026-12-03 (review S13): w przyszłym dniu główna liczba podsumowania zostaje „spożyte” (P7), bez zamiany na zaplanowane kcal.

## Weryfikacja: gdzie są skrypty

Skrypty są w scratchpadzie sesji (`/tmp/claude-1000/-home-muraii-Private-sano/37c28078-2dee-4614-825d-c7d8930431a2/scratchpad/`, może zniknąć po restarcie): `meal-state-core.mts` (32/32), `web-meal-state.mjs` (25/25) + `web-meal-state-data.mts`, `web-summary.mjs` (15/15) + `web-summary-data.mts`, `regression/{meal-core,step9-core,review-fixes}.mts`. Stare `meal-core` i `step9-core` zakładają „Domowy bez planów” i padają na danych użytkownika (dni 1.12 i 2.12 w profilu „Domowy”): nie usuwać tych danych, poprawić założenie w skryptach. `web-step5`–`web-step9` nieaktualne (porcje w planie usunięte, zadanie po MVP).

## Następne zadania (kolejka, wybór użytkownika)

1. ~~Wersjonowanie web i admin z changelogiem~~ (zakończone 2026-12-03).
2. ~~Admin: ostrzeżenie kcal produktu na żywo w formularzu~~ (zakończone 2026-12-03).
3. Zdjęcie potrawy (upload w adminie, wyświetlanie w web).
4. ~~PWA~~ (zakończone 2026-12-09, ADR 009). Zostaje tryb offline tygodnia.

---

# Zakończone: web — plan dnia (B): stany Zjedzony / Pomiń z cofnięciem, pełne podsumowanie dnia

Status: **zakończone** (2026-12-02): kroki 1–5, review poprawione.

Review (2026-12-02): bez błędów logiki. Poprawione: R1 pominięty bez `opacity` (przekreślony, `text-muted`, kontrast); R2 zablokowany Zjedzony przez `aria-disabled` z fokusem i jedną podpowiedzią na dzień; R3 przełącznik odsyła stan z ekranu (`from`), zmiana z nieaktualnej karty → „odśwież” zamiast cichego cofnięcia cudzej zmiany; R4 i R5 opisane w ADR 005 (`pg_dump` przed migracją na serwerze, `state` w bazie a domena); S6–S12 (komentarz, usunięty `formatForServings`, bez rzutowania `as MealState` i ogólny komunikat dla ukrytych pól, pusta komórka tabeli, `aria-label` „Wybierz przepis”, `MarginList` w `packages/ui/CLAUDE.md`, `fill` w celach dotyku). S13 (w przyszłym dniu główna liczba = zaplanowane) do decyzji użytkownika. Wynik: `meal-state-core` 32/32, `web-meal-state` 25/25, `web-summary` 15/15, `review-fixes` 17/17; `meal-core` i `step9-core` padają tylko na założeniu „Domowy bez planów” (dni użytkownika 1.12 i 2.12); lint, typecheck, format czyste.

Odpowiedzi użytkownika (2026-12-02):

1. P1 tak: przełączniki `aria-pressed`, drugi klik cofa, można przejść wprost Zjedzony ↔ Pominięty.
2. P3 tak: Zjedzony tylko dziś i wstecz, Pomiń w każdym dniu.
3. P4 **nie**: pominięty posiłek zostaje pełną kartą, tylko wyszarzoną. Porcje i „Zmień przepis” zostają, przy porze jest znacznik „Pominięty”.
4. P7 tak: tabela makro spożyte / zaplanowane bez celów makro.
5. P2, P5, P6, P8 przyjęte domyślnie.

Przy okazji (przed B, 2026-12-02):

- usunięte numery na marginesie z listy posiłków;
- wybór przepisu tylko z grupy posiłku, bez przełączania. Reguła jest w domenie, `step9-core` ma 34/34, Playwright 8/8.

## Cel

Na karcie posiłku są akcje **Pomiń** i **Zjedzony**, oba z cofnięciem. Podsumowanie dnia pokazuje **spożyte kcal na tle celu** (główna liczba, jak w referencji `docs/reference/screens/08-day-plan.png`), zaplanowane kcal oraz makro: białko, tłuszcze i węglowodany, osobno spożyte i zaplanowane. Bez zmiany schematu, bo kolumna `MealSlot.state` (`PLANNED | EATEN | SKIPPED`) jest od migracji A i repozytorium już ją zapisuje.

## Stan dziś

- Domena: `MEAL_STATES`, `MealSlot.state`. Brak metody zmiany stanu. `summarizeDay` liczy już `planned` (bez pominiętych) i `eaten` (tylko zjedzone).
- Core: `DayPlanDto` ma `planned`, `eaten`, `plannedVsGoal`, `MealDto.state`. Brak use case'u zmiany stanu. `changeDay` daje kontekst dnia i szablonu oraz jedno ponowienie przy konflikcie.
- Web: `DaySummary` pokazuje tylko zaplanowane kcal. `MealCard` nie pokazuje stanu i nie ma akcji.

## Propozycje do akceptacji (szczegóły w „Pytania”)

- **P1. Przyciski przełączane.** „Pomiń” i „Zjedzony” to przyciski `aria-pressed`. Klik na nieaktywnym ustawia stan, klik na aktywnym go cofa (wraca do zaplanowanego). Można przejść wprost z Zjedzony na Pominięty. Akcja wysyła stan docelowy, nie „przełącz”, więc dwuklik niczego nie psuje (tak samo jak porcje).
- **P2. Zjedzony tylko z przepisem**, bo bez przepisu nie ma kcal do „spożytych”. Pomiń działa także dla pustego posiłku, np. pominięta przekąska.
- **P3. Zjedzony tylko dla dziś i dni przeszłych.** W przyszłym dniu przycisk jest wyłączony z podpowiedzią. Pomiń działa w każdym dniu. Regułę ma domena, która dostaje „dziś” z zegara core.
- **P4. Pominięty posiłek się zwija:** zostaje nazwa, pora, przepis wyszarzony i „Pominięty” z cofnięciem. Bez porcji, makro i „Zmień przepis”. Przepis i porcje zostają w danych, a po cofnięciu wraca wszystko.
- **P5. Zjedzony posiłek zostaje edytowalny:** porcje i zmiana przepisu działają (korekta tego, co faktycznie zjedzone), a spożyte kcal przeliczają się od razu. Przy porze jest znacznik ✓ „zjedzony”.
- **P6. Wybór przepisu dla pominiętego posiłku** (np. wejście pod `/posilek/N` z adresu) przywraca stan zaplanowany: wybór przepisu oznacza, że posiłek jednak będzie.
- **P7. Podsumowanie:**
  - główny pasek to „Spożyte X kcal z celu Y”;
  - pod nim „Zaplanowane Z kcal” z dotychczasowym komunikatem względem celu (zostało / cel osiągnięty / ponad cel);
  - niżej tabela makro w stałych kolumnach z etykietami (lekcja UI): wiersze Spożyte i Zaplanowane, kolumny Kalorie, Białko, Tłuszcze, Węglowodany.

  Bez celów makro, bo profil ma tylko cel kcal, a cele makro wymagałyby zmiany schematu.

- **P8. Pasek tygodnia bez zmian:** pod datą dalej zaplanowane kcal. Spożyte widać po wejściu w dzień.

## Plan

- [x] 1. **Domena** (`day-plan.ts`):
  - `DayPlan.changeMealState(position, state, today)`;
  - reguły P2, P3 i P6: `chooseRecipe` na pominiętym posiłku zmienia stan na `PLANNED`;
  - porównanie spożytych z celem: istniejące `compareWithKcalGoal` (bez nowej logiki);
  - komunikaty błędów domeny po polsku.

  Weryfikacja: skrypt `meal-state-domain.mts`. Sprawdza:
  - wszystkie przejścia, także EATEN → SKIPPED i cofnięcia;
  - Zjedzony bez przepisu odrzucony;
  - Zjedzony w przyszłości odrzucony, dziś i wczoraj przyjęty;
  - Pomiń w przyszłości i bez przepisu przyjęty;
  - wybór przepisu przywraca pominięty;
  - `summarizeDay` po zmianach: spożyte tylko zjedzone, zaplanowane bez pominiętych.

  Plus regresja `meal-domain.mts`.
  - Wynik:
    - `DayPlan.changeMealState(position, state, today)`: stan docelowy, przejścia w każdą stronę;
    - `canMarkEatenOn(date, today)`, wyeksportowane dla flagi w DTO;
    - niezmiennik `create`: zjedzony posiłek ma przepis;
    - `chooseRecipe` przywraca pominięty posiłek do zaplanowanego, a zjedzony zostawia zjedzony;
    - porcje nie zmieniają stanu.

    `meal-state-domain.mts` 33/33. Regresja: `meal-domain` 36/36, `step9-core` 34/34, `meal-core` 30/30. Lint, typecheck i format czyste.

- [x] 2. **Core:**
  - use case `ChangeMealState` (`day.changeState`): zod na `state` z `MEAL_STATES`, przez `changeDay` (kontekst dnia i szablonu, ponowienie przy konflikcie jest bezpieczne, bo stan jest bezwzględny), „dziś” z `Clock`;
  - rejestracja w `meal-planning-module.ts`, wystawienie w fasadzie web;
  - `DayPlanDto`: `eatenVsGoal` (obok `plannedVsGoal`) oraz flaga `canMarkEaten` na dzień (`!future`), żeby UI nie liczyło dat.
  - (ustalone 2026-12-02, z opisu funkcjonalnego) `DayPlan.restore` toleruje posiłek `EATEN` bez przepisu (`SetNull` po usunięciu przepisu albo ręczny wpis): przy odczycie traktuje go jak `PLANNED`, żeby jeden zły wiersz nie blokował zmian w całym dniu (`create` dalej pilnuje reguły P2). Reguła w domenie, w tym samym kroku.

  Weryfikacja: skrypt `meal-state-core.mts` na bazie. Sprawdza:
  - pierwsza zmiana stanu zapisuje dzień z szablonu;
  - zła wersja szablonu odrzucona;
  - przyszły dzień + Zjedzony → błąd walidacji;
  - dwie zmiany naraz → ostatnia wygrywa;
  - sumy w DTO;
  - dzień z posiłkiem `EATEN` bez przepisu w bazie: odczyt pokazuje go jako zaplanowany, zmiana innego posiłku przechodzi;
  - sprzątanie.

  Plus regresja `meal-core.mts`, `step9-core.mts`, `review-fixes.mts`.

  - Wynik (2026-12-02): `meal-state-core.mts` 27/27 (m.in. `canMarkEaten` przeszłość / dziś / przyszłość, Zjedzony bez przepisu i w przyszłości → `DomainError`, P6 po wyborze przepisu, wprost Zjedzony → Pominięty, `eaten` i `eatenVsGoal`, zły stan i pozycja → `ZodError`, stara wersja szablonu → `ConflictError`, dwie zmiany naraz, `EATEN` bez przepisu w bazie odczytany jako zaplanowany i naprawiony przy następnym zapisie dnia); regresja `meal-core` 30/30, `step9-core` 34/34, `review-fixes` 17/17; lint, typecheck, format czyste. `canMarkEaten` liczy funkcja domeny `canMarkEatenOn` (z kroku 1), nie core.

- [x] 3. **Web, karta posiłku:**
  - `changeMealStateAction` (ten sam wzorzec co porcje: `PlanContext`, ciasteczko profilu, `refresh()`);
  - komponent `MealStateButtons` (P1, `submitWithoutReset`, błąd przy przyciskach);
  - `MealCard`: stany P4 i P5, znacznik ✓ przy porze, przycisk Zjedzony wyłączony w przyszłym dniu z podpowiedzią;
  - przyciski 44 px, nazwy dla czytnika „Śniadanie: zjedzony”.

  Weryfikacja w Playwright (telefon 390 px), skrypt `web-meal-state.mts`. Sprawdza:
  - Zjedzony → ✓ i spożyte rosną;
  - cofnięcie;
  - Pomiń → karta zwinięta, zaplanowane maleją;
  - Zjedzony → Pomiń wprost;
  - przyszły dzień: Zjedzony wyłączony, Pomiń działa;
  - pusty posiłek: tylko Pomiń;
  - dwuklik nie psuje stanu;
  - zrzut ekranu.

  - Wynik (2026-12-02): `web-meal-state.mjs` 17/17 (390 px): Zjedzony → ✓ przy porze, drugi klik cofa, wprost Zjedzony → Pominięty, pominięty według odpowiedzi na P4 (pełna karta, treść wyszarzona `opacity-60`, „Zmień przepis” i porcje zostają, makro z dopiskiem „nie wlicza się do planu”, zaplanowane kcal maleją), pusty posiłek tylko z Pomiń, dwuklik bez błędu, stan po odświeżeniu, przyszły dzień: Zjedzony wyłączony z podpowiedzią (`aria-describedby`), Pomiń działa; przyciski 44 px; konsola czysta. Zrzuty `web-meal-eaten.png`, `web-meal-skipped.png`, `web-meal-future.png`; dane testowe usunięte. Pliki: `actions.ts` (`changeMealStateAction`), nowy `meal-state-buttons.tsx`, `meal-card.tsx`, `day-plan-view.tsx`.

- [x] 4. **Web, podsumowanie dnia:** `DaySummary` według P7, tekst do formatowania przez `@sano/core/format`, makro przez istniejące formatery i wspólny układ kolumn z `NutritionFacts`, jeśli pasuje.

  Weryfikacja: Playwright, wartości spożyte i zaplanowane zgadzają się z sumą kart, komunikaty UNDER / MET / OVER, zrzut. Plus regresja `web-step5`–`web-step9`.

  - Wynik (2026-12-02): `web-summary.mjs` 15/15 (390 px): start 0 kcal spożyte, zaplanowane = suma kart, tabela Spożyte / Zaplanowane z makro, po Zjedzony spożyte = śniadanie i zaplanowane bez zmian, po Pomiń obiadu zaplanowane maleją, komunikaty UNDER / OVER (cel 800) / MET (cel = zaplanowane: „Plan osiąga cel.”), `th scope` dla czytnika, bez poziomego przewijania, konsola czysta; regresja `web-meal-state.mjs` 24/24. Pasek: zaplanowane jaśniej, spożyte pełnym kolorem, ponad cel czerwień. Zrzuty `web-summary.png`, `web-summary-over.png`. Starych `web-step5`–`web-step9` nie puszczałem: sprawdzają porcje − N + w planie, które celowo usunęliśmy (1 porcja na posiłek).

- [x] 5. **Dokumentacja:**
  - `docs/architecture.md`: stany posiłku i reguły P2, P3, P6;
  - ADR 005, punkt 6: części B już nie ma „w planie”;
  - `apps/web/CLAUDE.md`, jeśli dojdzie zasada UI;
  - kolejka w `todo.md`.

  Potem `/review` (subagent `reviewer`), poprawki i commit na prośbę.

Każdy krok kończy się czystymi lint, typecheck i format oraz pokazanym wynikiem. Czekam na akceptację przed następnym.

## Pliki

- `packages/domain/src/meal-planning/day-plan.ts` (+ eksport w `index.ts`, jeśli dojdą typy)
- `packages/core/src/application/meal-planning/day-plan.ts`, `dto.ts`, `meal-planning-module.ts`; `packages/core/src/composition/web.ts`
- `apps/web/src/features/day-plan/actions.ts`, `meal-card.tsx`, `day-summary.tsx`, `day-plan-view.tsx`, nowy `meal-state-buttons.tsx`
- ewentualnie `packages/core/src/format/*`: nowe teksty, np. „spożyte X z Y kcal”
- `docs/architecture.md`, `docs/decisions/005-…md`, `tasks/todo.md`

Bez zmian w schemacie, migracjach i seedzie.

## Ryzyka

- **„Dziś” w regule P3 przy dniu na granicy północy:** ekran z 23:59 i klik po 00:00. Domena dostaje „dziś” z zegara w chwili zapisu, więc wczorajszy dzień przechodzi, a ten, który był jutrem, staje się dziś. Wynik jest poprawny, najwyżej przycisk był wyłączony dłużej, niż trzeba.
- **Nieaktualny ekran w drugiej karcie:** stan jest bezwzględny i wygrywa ostatni zapis, tak samo jak przy porcjach. Akceptowalne dla domowników.
- **Archiwalny przepis w zjedzonym posiłku:** kcal dalej się liczą (`summarizeDay` bierze przepis po id). Przepis usunięty z bazy nie wlicza się do spożytych. To już dziś jest zachowanie A, opiszę je w architekturze.
- **Ukryte strony Next 16 w testach** (lekcja): zapytania przez `main:visible`.

## Weryfikacja

Skrypty w scratchpadzie (domena, core, Playwright), regresja wszystkich dotychczasowych skryptów web i core, lint, typecheck, format, build obu aplikacji bez bazy, ręczny podgląd na telefonie (http://192.168.100.94:7410).

## Pytania

1. **P1, przełączanie:** czy przyciski Pomiń / Zjedzony mają działać jako przełączniki (drugi klik cofa, można przejść wprost Zjedzony ↔ Pominięty)? Alternatywa to osobny przycisk „Cofnij” po zmianie stanu.
2. **P3, Zjedzony w przyszłości:** blokować (propozycja) czy pozwalać, np. przy planowaniu z wyprzedzeniem?
3. **P4, pominięty posiłek:** zwijać kartę (propozycja) czy zostawić pełną, tylko wyszarzoną?
4. **P7, makro bez celów:** wystarczy tabela spożyte / zaplanowane bez celów makro? Cele makro w profilu to zmiana schematu, czyli osobne zadanie.
5. Pozostałe propozycje (P2, P5, P6, P8) przyjmuję jako domyślne, chyba że coś zmienisz.

---

# Zakończone: web — plan dnia (A): profil, szablon posiłków, tydzień i plan wybranego dnia z wyborem przepisu (2026-12-02)

Status: **zakończone** (2026-12-02), kroki 1–9, dwa review poprawione. Część B (stany Zjedzony / Pomiń, pełne podsumowanie) w „Kolejne zadania”.

## Cel

Ekran startowy web to dzisiejszy plan wybranego profilu (referencja układu: `docs/reference/screens/08-day-plan.png`): posiłki w kolejności z nazwą i porą (przedział godzin, w którym należy zjeść, konkretna godzina albo „dowolna pora dnia”), na posiłku przepis z makro i kcal dla liczby porcji, porcje +/−, pusty posiłek z „Wybierz przepis”, zmiana przepisu przez grupy przepisów. Profil bez logowania (wybór w web, ciasteczko) z celem kcal i szablonem posiłków. Dolny pasek zakładek: Dzień, Profil. Ogólna lista przepisów znika z web.

## Ustalone (odpowiedzi użytkownika 2026-12-01)

1. **Profile bez logowania**, zapamiętane po stronie przeglądarki. Wybór: **ciasteczko** (serwer renderuje plan od razu; `localStorage` widzi tylko klient, więc pierwszy render byłby pusty).
2. **Szablon posiłków na profil** (liczba posiłków, pora i grupa każdego); nowy dzień powstaje z szablonu, zmiana szablonu nie rusza zapisanych dni.
3. **Nowy dzień: posiłki puste** z „Wybierz przepis”, bez losowania.
4. **Stany Zjedzony / Pomiń z cofnięciem**, „spożyte” tylko z zjedzonych (zadanie B; kolumna stanu już w migracji A).
5. **Cel kcal na profil**, ustawiany w `/profil`.
6. **Dni nie w adresie.** ~~W A plan jest zawsze na dziś~~ → **zmiana 2026-12-02:** dzień wybiera użytkownik; strona główna zawsze pokazuje tydzień pon–nd (planowanie posiłków na cały tydzień) i kalendarz z dowolną datą; wybrany dzień w ciasteczku sesyjnym (po zamknięciu przeglądarki wraca dziś); przeszłe dni edytowalne; w pasku pod datą zaplanowane kcal, dni z przepisem wyróżnione.
7. **Bez ogólnej listy przepisów w web.** Zakładki: Dzień, Profil. Grupy przepisów dostępne tylko z wyboru przepisu dla posiłku (~~domyślnie grupa posiłku, możliwość przejścia do innych grup~~ → zmiana 2026-12-02: tylko grupa posiłku, bez przełączania). Strona szczegółów `/przepisy/<id>` zostaje (link z posiłku).
8. **Dwa zadania:** A (to) i B (stany, podsumowanie, pasek tygodnia).
9. **Profile zakłada użytkownik w web** (ekran wyboru: lista profili + „Nowy profil”); admin bez zarządzania profilami.
10. **Posiłek w szablonie ma nazwę** (np. „Śniadanie”) **i porę**: przedział godzin (od–do), w którym należy go zjeść, konkretna godzina albo „dowolna pora dnia” (wszystkie trzy warianty, 2026-12-01).
11. **Grupa posiłku w szablonie jest wymagana.**

## Stan dziś

- Baza: `DayPlan { id, date @unique }`, `MealSlot { position, recipeId?, servings }`: bez profilu, pory, grupy i stanu. Danych planów brak (seed je czyści).
- Domena: `DayPlan` (1–8 posiłków, kolejne pozycje), port `DayPlanRepository` bez implementacji.
- Web: `/` = tymczasowa lista przepisów, `/przepisy/<id>` = szczegóły z `?porcje=`; fasada `getWebCore()` tylko z odczytem (ADR 004).

## Plan (zadanie A)

- [x] 1. **Decyzje i model:** `docs/architecture.md` (Profil, szablon, DayPlan, MealSlot, pora, stan; „Dzienny cel kcal” na profil zamiast jednej wartości) i ADR 005: profile bez logowania w ciasteczku; web dostaje zapis w kontekście planowania i profili (zmiana zasady „web tylko odczyt” z ADR 004, granica: nadal nic z katalogu i przepisów).
- [x] 2. **Baza (zmiana schematu, zaakceptowana 2026-12-01):** `Profile { name, dailyKcalGoal }`, `ProfileMeal { profileId, position, name, timeKind, timeFrom?, timeTo?, groupId }` (szablon; `timeKind`: `ANY | AT | RANGE`, czasy w minutach od północy: `AT` tylko `timeFrom`, `RANGE` oba, `ANY` żaden; grupa wymagana, usunięcie grupy użytej w szablonie blokowane), `DayPlan { profileId, date, @@unique([profileId, date]) }`, `MealSlot` + kopia z szablonu: `name`, `timeKind`, `timeFrom?`, `timeTo?`, `groupId?` (`SetNull` przy usunięciu grupy: zapisany dzień nie blokuje słownika), `state` (`PLANNED | EATEN | SKIPPED`, domyślnie `PLANNED`, używany w B). Jedna migracja dla A i B; danych do przeniesienia brak. Seed: profil „Domowy” z szablonem 4 posiłków (śniadania / obiady / … z istniejących grup).
  - Weryfikacja: migracja, generate, seed, restart dev; `\d` tabel.
  - Wynik: migracja `20261201090000_meal_planning` (SQL z `prisma migrate diff`, zastosowana `migrate deploy`, bo `migrate dev` wymaga trybu interaktywnego przy ostrzeżeniu o nowej unikalności; tabele planów były puste); seed: profil „Domowy”, cel 2000 kcal, 4 posiłki (Śniadanie 7:00–9:00, Obiad 13:00–15:00, Przekąska 16:00, Kolacja dowolna pora); restart dev, strony 200, typecheck czysty. **Do naprawy w kroku 4:** usunięcie grupy użytej w szablonie profilu kończy się błędem FK (`ProfileMeal_groupId_fkey`) zamiast komunikatu (dane bezpieczne, ale admin pokazuje ekran błędu).
- [x] 3. **Domena (`meal-planning`):** `Profile` (nazwa 1–40 znaków, cel kcal 800–6000), `MealTime` (value object: dowolna pora / o godzinie / przedział od–do z `od < do`, w obrębie doby), `MealTemplate` (1–8 posiłków: nazwa 1–40 znaków, pora, grupa), `DayPlan.fromTemplate(profile, date)`, `chooseRecipe(position, recipeId)`, `changeServings(position, servings)`; makro posiłku = makro przepisu na porcję × porcje (reguła `scaleRecipe`). Porty `ProfileRepository`, `DayPlanRepository` (po profilu i dacie).
  - Weryfikacja: skrypt (szablon → dzień z kopią pór i grup, wybór przepisu, porcje 1–20, przedział z `od ≥ do` i godzina poza dobą odrzucone, posiłek bez nazwy / grupy odrzucony, szablon z 0 / 9 posiłkami odrzucony).
  - Wynik: `meal-time.ts` (`MealTime`: ANY / AT / RANGE, minuty 0–1439), `profile.ts` (`Profile` z szablonem `TemplateMeal[]`, stałe limitów, `MIN/MAX_MEALS_PER_DAY` przeniesione tutaj), `day-plan.ts` (przepisany: profil, kopia nazwy / pory / grupy, stan, `fromTemplate`, `chooseRecipe(position, recipe)` tylko dla opublikowanego, `changeServings` tylko z przepisem, `isSaved` / `version`), `day-summary.ts` (`summarizeDay`: posiłek = `scaleRecipe(…).totalNutrition`, zaplanowane bez pominiętych, spożyte tylko zjedzone), porty `ProfileRepository`, `DayPlanRepository`; `ProfileId`. Skrypt `meal-domain.mts` 36/36, typecheck, lint, format czyste.
- [x] 4. **Core** (+ admin: usunięcie grupy z szablonu profilu → komunikat „grupa jest w szablonie profilu X”, sprawdzane w tej samej transakcji co przepisy): moduł `meal-planning-module.ts` dla fasady web: `profiles.{list, create, get, update}` (nazwa, cel, szablon), `day.get(profileId)` (zapisany plan na dziś albo podgląd z szablonu; odczyt niczego nie zapisuje), `day.chooseRecipe`, `day.changeServings` (pierwsza zmiana zapisuje dzień z szablonu; dwie karty naraz → unikalność `[profileId, date]` obsłużona jako „odśwież”), `recipeChoice.{groups, list(groupId, query)}` (opublikowane przepisy grupy z kcal na porcję). „Dziś” w strefie `Europe/Warsaw` (zmienna w `.env.example`), nie z zegara serwera.
  - Weryfikacja: skrypt na bazie (dwa profile niezależne, dzień z szablonu, wybór, porcje, archiwalny przepis w zapisanym dniu, szkic nie do wybrania), sprzątanie.
  - Wynik: repozytoria `PrismaProfileRepository` (szablon zastępowany w całości, wersja po `updatedAt`, nazwa unikalna → konflikt pola) i `PrismaDayPlanRepository` (utworzenie dnia; drugi zapis tego samego dnia → konflikt; zmiana z kontrolą wersji, posiłki po id); `Clock` + `zonedClock(APP_TIME_ZONE)`, domyślnie `Europe/Warsaw` (`.env.example`, `docker-compose.yml`); use case'y `profiles.{list,get,create,update}` (zod: pory „GG:MM” → minuty, ścieżki `meals.N.timeTo` itd., grupy sprawdzane w bazie), `day.{today,chooseRecipe,changeServings}` (odczyt = podgląd z szablonu bez zapisu; pierwsza zmiana zapisuje dzień; konflikt ponawiany raz, bo zmiany są bezwzględne); `recipes.list({ groupId, query })`; fasada web: `profiles`, `day`; `formatMealTime`, `formatClock`, `formatClockInput`. Admin: port `deleteIfUnused` zwraca blokujące przepisy **i profile**, komunikat łączy oba powody. Skrypt `meal-core.mts` 30/30 (m.in. dwie karty naraz: obie zmiany zapisane, jeden dzień), lint, typecheck, format czyste.
- [x] 5. **Web, szkielet:** layout z dolnym paskiem zakładek (Dzień, Profil; `aria-current`, cele ≥ 44 px, safe-area na telefonie); `/` bez listy przepisów; wybór / założenie profilu przy pierwszym wejściu (ciasteczko `httpOnly`, `SameSite=Lax`); `/profil`: przełączenie profilu, nazwa, cel kcal, szablon (dodaj / usuń / ↑↓ posiłek: nazwa, pora: dowolna / o godzinie / od–do, grupa).
  - Weryfikacja: Playwright 390 px: pierwszy start → założenie profilu → Dzień; edycja szablonu i celu; przełączenie profilu.
  - Wynik: `TextField`, `SelectField`, `FormState` przeniesione z admina do `@sano/ui` (bez stanu), `useRowErrors` i `submitWithoutReset` do `@sano/ui/form-hooks` (`"use client"`); `toFormError` zostaje w aplikacjach (zależy od Next i błędów core). Web: ciasteczko `sano-profile` (`httpOnly`, `SameSite=Lax`, rok; bez `secure`, bo HTTP w VPN), `loadCurrentProfile` (nieistniejący profil = wybór, bez błędu), akcje wyboru / utworzenia / zapisu / „Zmień profil”, `ProfileChooser`, `ProfileForm` (nazwa, cel, szablon: nazwa, pora przedział / godzina / dowolna z polami `type="time"`, grupa, ↑↓ Usuń, domyślny szablon 3 posiłków), dolny pasek zakładek Dzień / Profil, ikony `CalendarIcon`, `UserIcon`; `/` = wybór profilu albo prosta lista dzisiejszych posiłków (karty w kroku 6); usunięta ogólna lista przepisów; powrót ze strony przepisu „Plan dnia”. Playwright 390 px `web-step5.mjs` 18/18, konsola czysta; zrzuty `web-chooser.png`, `web-new-profile.png`, `web-profile.png`.
  - Do kroku 8 (dostępność): przyciski ↑ / ↓ / Usuń w szablonie mają 36 px (rozmiar `sm`), mniej niż 44 px celu dotyku na telefonie.
- [x] 6. **Web, dzisiejszy plan** (`/`): karty posiłków: nazwa + pora (np. „Śniadanie · 7:00–9:00”, „Przekąska · 16:00”, „Kolacja · dowolna pora dnia”), przepis (nazwa, makro i kcal dla porcji, link do `/przepisy/<id>?porcje=`), porcje +/−, „Zmień przepis”; pusty posiłek: „Wybierz przepis”. Prosta suma kcal zaplanowanych (pełne podsumowanie w B).
  - Weryfikacja: Playwright 390 px: dzień z szablonu, porcje zmieniają kcal i link, dzień zapisuje się dopiero przy pierwszej zmianie.
  - Wynik: `TodayPlan` (podsumowanie + `MarginList` posiłków), `MealCard` (nazwa i pora, przepis z linkiem `?porcje=N`, makro dla porcji w kolumnach z etykietami, „Zmień przepis” / „Wybierz przepis” → `/posilek/N`, informacja o przepisie wycofanym z aplikacji), `MealServings` („− N +”: przycisk wysyła docelową liczbę porcji, więc dwuklik nie liczy podwójnie), `DaySummary` (zaplanowane kcal na tle celu, pasek, „zostało / ponad cel”), wspólne `NutritionFacts` (też strona przepisu), `formatForServings` („dla 2 porcji”, zamiast „Na 1 porcja”), `NutritionValues` w `@sano/core`. Playwright 390 px `web-step6.mjs` 14/14 (dwa przebiegi; pierwszy przebieg po dodaniu akcji czekał na kompilację dev), zrzut `web-today.png`. Linki do `/posilek/N` dają 404 do kroku 7.
- [x] 7. **Web, wybór przepisu** (`/posilek/N`, bez daty w adresie): grupa posiłku na start (zawsze jest), przejście do innych grup, lista opublikowanych przepisów grupy (nazwa, kcal i makro na porcję), wyszukiwarka po nazwie, wybór → powrót do planu. Jedyne wejście do grup przepisów w web.
  - Weryfikacja: Playwright: wybór, zmiana przepisu, inna grupa, posiłek w zapisanym dniu, którego grupę usunięto.
  - Wynik: `/posilek/[n]` (`?grupa=&szukaj=`: filtry, nie data) z `RecipeChoice`: przyciski grup w poziomym pasku (bieżąca `aria-current`, grupa posiłku oznaczona dla czytnika), wyszukiwarka GET (`next/form`), karty przepisów z czasem i makro na porcję (`NutritionFacts`), „Zobacz przepis”, „Wybierz” (`ChooseRecipeButton`, akcja `chooseRecipeAction` → zapis i powrót na „Dziś”, błąd przy przycisku), bieżący przepis „W posiłku”; nagłówek „Wybierz / Zmień przepis” + „Obiad · 13:30”; zła grupa w adresie → grupa posiłku; zły numer posiłku → `not-found`; bez profilu → wybór profilu. Playwright 390 px `web-step7.mjs` 20/20, zrzut `web-choice.png`. Przypadek „grupa posiłku usunięta w zapisanym dniu” obsłużony w kodzie (start od pierwszej grupy), sprawdzę w kroku 8.
- [x] 9. **Wybrany dzień i tydzień (zmiana zakresu 2026-12-02):** domena: tydzień pon–nd dla daty (`weekOf`, `addDays`); port `DayPlanRepository.findInRange`; core: `day.get({ profileId, date })` zamiast „dziś”, `day.week({ profileId, date? })` → dziś, wybrany dzień, 7 dni z zaplanowanymi kcal i znacznikiem „ma przepis”; zmiany planu na dacie z formularza (dzień z ekranu), kontrola profilu i wersji szablonu zostaje; web: ciasteczko sesyjne `sano-day`, akcja wyboru dnia, pasek tygodnia (← / → tydzień, „Dziś”, pole daty z kalendarzem telefonu), tytuł „Dziś” albo data, `/posilek/N` dla wybranego dnia.
  - Weryfikacja: skrypt (tydzień przez granicę miesiąca / roku, kcal dni), Playwright 390 px (wybór dnia, inny tydzień, data z kalendarza, plan innego dnia niezależny od dzisiejszego, odświeżenie zachowuje dzień).
  - Wynik: domena `calendar.ts` (`weekOf`, `addDays`, `isCalendarDate`), `kcal-goal.ts` (`compareWithKcalGoal`: UNDER / MET / OVER, MET przy |różnicy| < 0,5 kcal); port `findInRange`; core `day-plan.ts` (zamiast `today-plan.ts`): `day.resolve` (data z ciasteczka albo dziś; zła data = dziś), `day.get({ profileId, date })`, `day.week` (7 dni z kcal i „ma przepis”, `previousWeek` / `nextWeek`), zmiany na dacie z ekranu + kontrola wersji szablonu dla niezapisanego dnia; `DayPlanDto.today`, `profileVersion`, `plannedVsGoal`; formatery `formatDayTitle`, `formatWeekdayShort`, `formatDayOfMonth`, `formatKcalValue`. Web: ciasteczko sesyjne `sano-day`, `selectDayAction`, `WeekBar` (← / → tydzień, „Dziś”, `DatePicker` z kalendarzem telefonu, 7 dni z kcal, wybrany `aria-current="date"`, dziś podkreślony), tytuł „Dziś” albo „Środa, 9 grudnia”, `/posilek/N` dla wybranego dnia (data w nagłówku). Skrypt `step9-core.mts` 23/23, Playwright `web-step9.mjs` 14/14, zrzuty `web-week.png`, `web-week-other.png`.
- [x] 8. **Domknięcie:** dokumentacja (architecture, `apps/web/CLAUDE.md`, ADR 004/005), lint, typecheck, build bez bazy, zrzuty 390 px, `/review`.
  - Wynik (2026-12-02, przed review): dokumentacja (`apps/web/CLAUDE.md`: fasada, ciasteczko profilu, ekrany, formularze z `@sano/ui`, cele ≥ 44 px; `packages/ui/CLAUDE.md`: pola formularzy i `@sano/ui/form-hooks`; `packages/core/CLAUDE.md`: moduły planowania i `Clock`; `architecture.md`: opis `apps/web`; ADR 004: fasada web rozszerzona przez ADR 005). Szablon profilu: ↑/↓ `icon` (44×44), „Usuń” / „Dodaj posiłek” `md` (44 px). Posiłek, którego grupę usunięto po zapisaniu dnia: karta „Bez przepisu.” + „Wybierz przepis”, wybór startuje od pierwszej grupy, konsola czysta. Lint, typecheck, format czyste; `next build` admina i web z błędnym `DATABASE_URL` przechodzi. Regresja: `meal-domain` 36/36, `meal-core` 30/30, `facades` 6/6 (web: 10 operacji, admin: 24), `review-fixes` 17/17, web: `web-step5` 18/18, `web-step6` 14/14, `web-step7` 20/20; admin (pola formularzy przeniesione do `@sano/ui`): `step4` 18/18, `step5` 25/25, `step6` 24/24, `live` 14/14, `step7` 21/21. Testy `web-step5`, `step4`, `step7` zaktualizowane do zamierzonych zmian (karty zamiast listy, id grupy z listy zamiast stałego, brak ogólnej listy przepisów w web). Review (2026-12-02): bez błędów psujących dane; poprawione:
    - R1: formularze planu odsyłają `PlanContext` (profil, dzień, wersja szablonu); akcja porównuje profil z ciasteczkiem, use case pracuje na dniu z ekranu i odrzuca zmianę niezapisanego dnia przy innym szablonie (po zmianie zakresu „nowy dzień po północy” znika: dzień jest jawny).
    - R2: „Zmień przepis”, „Wybierz”, „Dziś” w rozmiarze 44 px.
    - R3: porównanie z celem w domenie (`compareWithKcalGoal`), `DaySummary` tylko formatuje.
    - R4: zapis profilu tylko dla profilu z ciasteczka.
    - D1: `NotFoundError.resource`; brak profilu / zepsute ciasteczko w akcjach planu → wybór profilu, brak przepisu → komunikat przy przycisku. D2: zła wartość przy wyborze profilu → powrót do wyboru. D4–D7, D11: komentarz w schemacie (nad `DayPlan`), JSDoc `deleteIfUnused`, komunikat ESLint, `architecture.md`, „Najwyżej 8 posiłków”. D9: zegar z `formatToParts`. D3 → kolejka po MVP. D8, D10 bez zmian (świadomie).
  - Regresja po poprawkach i kroku 9: `meal-domain` 36/36, `meal-core` 30/30, `step9-core` 23/23, `facades` 6/6, web `web-step5` 18/18, `web-step6` 14/14, `web-step7` 20/20, `web-step9` 14/14; lint, typecheck, format, `next build` obu aplikacji bez bazy czyste. Review kroku 9 (2026-12-02), poprawione:
    - Błąd: daty z końca zakresu JS (rok 9999) wywracały stronę główną bez wyjścia. Domena: techniczny zakres planu 1900–2999 (`isPlanDate`, `MIN/MAX_PLAN_DATE`), `addDays` sprawdza wynik; zod w core odrzuca daty spoza zakresu; `DatePicker` z `min` / `max`.
    - Błąd: na telefonie / w PWA ciasteczko sesyjne żyje tygodniami, więc następnego dnia aplikacja otwierałaby się na wczoraj. Ciasteczko `data@dzieńWyboru`, `day.resolve` uznaje wybór tylko w dniu wyboru; wybór „dziś” usuwa ciasteczko.
    - Ryzyka: `DatePicker` wysyła tylko pełną datę w zakresie (wpisywanie roku z klawiatury nie odpala 4 zapisów); `RecipeRepository.findByIds` (jeden odczyt na tydzień); tytuł z rokiem, gdy inny niż bieżący (`formatDayHeading`, `formatDayLabel`); `NotFoundError.resource` jako zamknięta unia typów.
    - Drobne: komentarz `PlanContext`, tekst `not-found`, `architecture.md`, ADR 005 (zmiana 2026-12-02), wielka litera tytułu w formatterze zamiast w aplikacji, tolerancja celu zgodna z zaokrągleniem (MET dla −0,5 ≤ różnica < 0,5), procent celu w dół / w górę (bez „zostało… (100%)”), pasek tygodnia: komórki ≥ 44 px na 360 px, `text-xs`, nazwa przycisku zawiera widoczny tekst (opis dla czytnika dopisany, WCAG 2.5.3).
    - Świadomie bez zmian: „dziś” liczone osobno w `resolve` / `week` / `get` (rozjazd możliwy tylko w sekundzie północy), szerokość paska postępu w komponencie (prezentacja).
  - Regresja końcowa: `meal-domain` 36/36, `meal-core` 30/30, `step9-core` 31/31, `facades` 6/6, `review-fixes` 17/17; web `web-step5` 18/18, `web-step6` 14/14, `web-step7` 20/20, `web-step9` 20/20; admin `step7` 21/21; lint, typecheck, format, `next build` obu aplikacji bez bazy czyste.

## Pliki

- baza: `schema.prisma`, migracja `*_meal_planning`, `seed.ts`
- domena: `meal-planning/{profile.ts (szablon jako `TemplateMeal`),meal-time.ts,day-plan.ts,profile-repository.ts,day-plan-repository.ts}`, `index.ts`
- core: `application/meal-planning/*` (use case'y, zod, DTO), `meal-planning-module.ts`, `infrastructure/prisma/{prisma-profile-repository.ts,prisma-day-plan-repository.ts,mappers.ts,repositories.ts}`, `application/repositories.ts`, `composition/web.ts`, `presentation/format.ts` (pora posiłku)
- web: `app/layout.tsx`, `app/page.tsx`, `app/profil/page.tsx`, `app/posilek/[n]/page.tsx`, `features/{day-plan,profile,recipe-choice,navigation}/*`; usunięta lista przepisów (`features/recipes/recipe-list.tsx`)
- docs: `architecture.md`, `apps/web/CLAUDE.md`, ADR 005, ADR 004 (status)

## Ryzyka

- **Web dostaje zapis:** zmiana zasady z ADR 004. Granica: web zapisuje tylko planowanie i profile; katalog i przepisy nadal tylko admin.
- **Profil bez logowania:** każdy w VPN może przełączyć się na cudzy profil. Na MVP akceptowalne (zaufani domownicy), logowanie później.
- **Ciasteczko z nieistniejącym profilem** (usunięty, inna baza): traktować jak brak profilu → ekran wyboru, bez błędu.
- **Strefa czasu „dziś”:** serwer w Dockerze ma zwykle UTC; „dziś” liczone w `Europe/Warsaw`.
- **Edycja opublikowanego przepisu** zmienia kcal w zapisanych dniach (plan wskazuje przepis, nie kopię). Na MVP akceptowalne.

## Weryfikacja

- [ ] lint, typecheck, format; `next build` web i admin bez bazy
- [ ] skrypty domeny i use case'ów (scratchpad, przez `composition/web.ts`)
- [ ] Playwright 390 px: pierwszy start, profil i szablon, dzisiejszy plan (porcje, kcal), wybór przepisu przez grupy, zakładki; konsola bez błędów
- [ ] zrzuty 390 px: plan dnia, wybór przepisu, profil

## Pytania

Brak (wszystkie rozstrzygnięte 2026-12-01).

---

# Zakończone: core podzielony na konteksty i fasady aplikacji (2026-12-01)

Status: **zakończone**, zacommitowane (`ab0e7ba`, razem z CRUD przepisów). Kierunek wybrany przez użytkownika: „Konteksty + osobne fasady”.

## Cel

`packages/core/src/container.ts` to dziś płaski obiekt z 26 use case'ami dla obu aplikacji: nie widać kontekstów (katalog, przepisy, ustawienia), web ma dostęp do zapisu (np. `deleteProduct`), a tworzenie repozytoriów miesza się z rejestracją use case'ów. Po zmianie: moduł na kontekst z jawnymi zależnościami i dwie fasady, web tylko z odczytem opublikowanych przepisów, admin z zarządzaniem. Bez zmian w domenie, use case'ach, bazie i zachowaniu aplikacji.

## Plan

- [x] 1. **Infrastruktura:** `infrastructure/prisma/repositories.ts`: `createPrismaRepositories(prisma)` → `{ products, measureUnits, recipes, recipeGroups, settings }` (typ `Repositories`). Jedno miejsce, które zna implementacje Prisma.
- [x] 2. **Moduły kontekstów** (fabryki, każda bierze tylko potrzebne repozytoria):
  - `application/catalog/catalog-module.ts` → `{ products: { list, get, create, update, publish, archive, delete }, measureUnits: { list, create, rename, delete } }`;
  - `application/recipes/recipes-module.ts` → `{ published: { list, details }, admin: { list, form, create, update, publish, archive, delete }, groups: { list, create, rename, delete } }`;
  - `application/settings/settings-module.ts` → `{ get, update }`.
- [x] 3. **Fasady (composition root):** `composition/web.ts` → `getWebCore()` = `{ recipes: published, recipeGroups: { list } }`; `composition/admin.ts` → `getAdminCore()` = `{ catalog, recipes: admin, recipeGroups, settings }`. Wspólny leniwy singleton repozytoriów (połączenie z bazą dopiero przy pierwszym użyciu, nie podczas `next build`). Osobne wejścia pakietu `@sano/core/web` i `@sano/core/admin` (oba `server-only`); `@sano/core` zostaje dla typów DTO, błędów i stałych. `container.ts` znika.
  - Weryfikacja: typecheck core; skrypt w scratchpadzie woła obie fasady.
- [x] 4. **Aplikacje:** 26 wywołań w 22 plikach (admin 19, web 3) na nowe ścieżki, np. `getAdminCore().recipes.publish.execute(...)`, `getWebCore().recipes.details.execute(...)`. Reguła ESLint `no-restricted-imports` w `apps/web`: zakaz `@sano/core/admin` (i odwrotnie w adminie `@sano/core/web`), żeby granica była sprawdzana, a nie tylko opisana.
  - Weryfikacja: lint, typecheck; próba importu `@sano/core/admin` w web daje błąd lintera.
  - Wynik kroków 1–4 (2026-12-01): `application/repositories.ts` (zestaw portów) + `infrastructure/prisma/repositories.ts`; moduły `catalog-module.ts`, `recipes-module.ts` (trzy fabryki: `createPublishedRecipes`, `createRecipeAdministration`, `createRecipeGroups`, żeby web tworzył tylko swoje), `settings-module.ts`; `composition/{repositories,web,admin}.ts`, wejścia `@sano/core/web` i `@sano/core/admin`; `container.ts` usunięty. 17 plików w aplikacjach przepiętych (26 wywołań). ESLint: web nie importuje `@sano/core/admin` ani `@sano/db`, admin nie importuje `@sano/core/web` ani `@sano/db` (próbny import daje błąd). Skrypt `facades.mts` 6/6 (web: 3 operacje odczytu, admin: 24), typecheck i lint czyste, wszystkie strony 200, Playwright `step7` 23/23 przez fasady.
- [x] 5. **Dokumentacja:** `CLAUDE.md` (root: „aplikacje wołają tylko `getCore()`”), `packages/core/CLAUDE.md`, `apps/web/CLAUDE.md`, `apps/admin/CLAUDE.md`, `docs/architecture.md` (moduły i przepływ danych, diagram serwer / przeglądarka z rozmowy 2026-11-30), nowy ADR 004 (moduły kontekstów i fasady aplikacji: dlaczego, alternatywy).
  - Wynik (2026-12-01): ADR 004 (kontekst, decyzja, konsekwencje, alternatywy: jeden `getCore()` z modułami, osobny serwis API, kontener DI); ADR 001 ze statusem „uzupełniona przez ADR 004”; `architecture.md`: tabela modułów i przepływ danych z diagramem przeglądarka → serwer Next → fasada → core → domena / Prisma; `CLAUDE.md` (root, core, web, admin): fasady, nowy use case, granica pilnowana przez ESLint, skrypty weryfikacyjne przez `composition/*`. Brak odwołań do `getCore` / `container.ts` poza historią w `tasks/`.
- [x] 6. **Domknięcie:** build obu aplikacji bez bazy, regresja Playwright (`step4`–`step7`, `live`, `review-ui`) i skryptów, `/review`.
  - Wynik (2026-12-01): lint, typecheck, format czyste; `next build` admina i web z błędnym `DATABASE_URL` przechodzi. Regresja: `facades` 6/6, `review-fixes` 17/17, Playwright `step4` 18/18, `step5` 25/25, `step6` 24/24, `live` 14/14, `step7` 23/23, `review-ui` 12/12. `step3.mts` (stary skrypt z CRUD) przechodzi do miejsca, w którym zakłada publikację szkicu z archiwalnym zamiennikiem: od decyzji R2 to celowo zablokowane, pokrywa to `review-fixes`. Review (2026-12-01): bez błędów zmieniających zachowanie; poprawione:
    - R1: ESLint łapał tylko importy statyczne. Dodane: wzorzec ścieżek do źródeł `packages/(core|db)/` i `no-restricted-syntax` na dynamiczne `import()` fasady drugiej aplikacji i `@sano/db`; sprawdzone próbnymi importami (statyczny, typ, reeksport, ścieżka, dynamiczny: wszystkie błąd; własna fasada OK). Zdanie w ADR 004 poprawione.
    - R2 + D4: fasada web ładowała kod admina (wspólny plik modułu przepisów). Podział: `published-recipes-module.ts`, `recipe-administration-module.ts`, `recipe-groups-reading-module.ts` (+ `list-recipe-groups.ts`), `recipe-groups-module.ts`; `RECIPE_LIST_LIMITS` w `recipe-limits.ts` (bez zod). Graf importów fasady web: tylko odczyt przepisów i grup + repozytoria.
    - D1 (ADR: `settings` w katalogu), D2 (`CatalogModule` usunięty), D3/D5 (JSDoc: trzy fabryki przepisów, `recipes.list` w adminie ≠ w web), D7 (nazwa w planie).
    - D6 → zadanie po MVP (lista „Kolejne zadania”).

## Pliki

- core: `infrastructure/prisma/repositories.ts`, `application/{catalog,recipes,settings}/*-module.ts`, `composition/{web,admin,repositories}.ts`, usunięty `container.ts`, `index.ts`, `package.json` (exports)
- apps: 19 plików admina, 3 web, `eslint.config.*` obu aplikacji
- docs: jw. + `docs/decisions/004-core-modules-and-facades.md`

## Ryzyka

- Duży diff mechaniczny w aplikacjach: robię go po kroku 3, gdy typy fasad są gotowe, więc typecheck wskaże każde miejsce.
- Nazwy use case'ów w modułach (`recipes.admin.form`) są krótsze niż klasy (`GetRecipeForm`): klasy zostają, zmienia się tylko ścieżka wywołania.
- Skrypty weryfikacyjne w scratchpadzie importują `container.ts`: przepiszę je na fasady.

## Pytania (odpowiedź 2026-12-01: wszystkie propozycje przyjęte)

1. **Nazwy i wejścia:** `getWebCore()` z `@sano/core/web` i `getAdminCore()` z `@sano/core/admin`. OK?
2. **Web a grupy:** web dostaje tylko `recipeGroups.list` (używa go lista przepisów). Bez zapisu. OK?
3. **ADR 004:** czy zapisać tę decyzję jako osobny ADR (proponuję tak, bo zmienia zasadę z ADR 001: „aplikacje wołają tylko `getCore()`”)?

---

# Zakończone: CRUD przepisów w adminie (2026-11-30)

Wszystkie kroki zrobione, review przeprowadzone i poprawione (krok 8). Zacommitowane: `5ce907e` (migracja), `ab0e7ba`.

## Cel

Admin dodaje i edytuje przepisy: nazwę, grupy, czasy, bazową liczbę porcji, składniki (produkt, gramy, miara domowa, kolejność) z zamiennikami, kroki i wskazówki. Przepis ma cykl życia jak produkt (szkic → opublikowany → archiwalny) i web pokazuje tylko opublikowane. Zamiennik dostaje ostrzeżenie, gdy jego kcal odbiega od składnika o więcej niż próg z ustawień. Zdjęcie potrawy to osobne zadanie.

## Ustalone wcześniej

- Status szkic / opublikowany / archiwalny, istniejące przepisy → opublikowane (jak produkty).
- Składnik i zamiennik: tylko **opublikowany** produkt (`Product.isAvailableForNewRecipes()`); archiwalny zostaje w przepisie, który już go ma, ale nie da się go dodać na nowo.
- Miara składnika i zamiennika tylko z miar danego produktu.
- Co najmniej jedna grupa, wybór wielu.
- Przepis z archiwalnym produktem oznaczony na liście w adminie; na stronie produktu link do przepisu (TODO w `product-details.tsx`).
- Ostrzeżenie kcal zamiennika z progiem w ustawieniach (domyślnie 10%), reguła w domenie.

## Plan

- [x] 1. **Baza (zmiana schematu, zaakceptowana 2026-11-30):** enum `RecipeStatus { DRAFT, PUBLISHED, ARCHIVED }` i `Recipe.status` (domyślnie `DRAFT`). Migracja ustawia istniejącym przepisom `PUBLISHED`; seed tworzy opublikowane.
  - Weryfikacja: migracja, generate, seed, restart dev; `select status, count(*)`.
  - Wynik: migracja `20261130181543_recipe_status` (3 przepisy → `PUBLISHED`, po seedzie też 3 × `PUBLISHED`); typecheck, lint, format czyste; web `/` i `/przepisy/<id>` oraz admin `/` → 200.
- [x] 2. **Domena** (+ adapter Prisma w core, żeby core implementował rozszerzony port):
  - `Recipe`: status, `draft` / `update` / `publish` / `archive`, `isEditable` (szkic i opublikowany), `canBeDeleted` (szkic), `isListedInApp` (opublikowany), `isViewableInApp` (opublikowany i archiwalny), `publicationIssues()` (≥ 1 składnik i ≥ 1 krok, pilnowane też przy edycji opublikowanego); niezmienniki: nazwa 1–100, czasy całkowite 0–1440 min, łączny ≥ przygotowania, kroki i wskazówki przycięte i niepuste, gramy > 0, produkt raz w przepisie, zamiennik ≠ składnik i raz na składnik, unikalne id;
  - `checkRecipeProducts(details, products, previousProductIds)` → lista naruszeń ze ścieżkami pól (`ingredients.2.productId`, `….substitutes.1.measureId`): produkt istnieje, nowy tylko opublikowany (archiwalny / szkic zostaje, jeśli przepis już go miał), miara należy do produktu;
  - `checkSubstituteKcal`: kcal zamiennika dla jego gramów vs kcal składnika; bez ostrzeżenia poniżej 10 kcal różnicy (jak przy produkcie);
  - `AppSettings.substituteKcalTolerancePercent` (domyślnie 10%);
  - port `RecipeRepository`: `findAll({ groupId, status, query })`, `save(recipe, expectedStatus?)`, `delete(id, expectedStatus)`. **Zmiana względem planu:** bez `findUsingProduct` (jest już `ProductRepository.usages`); składniki i zamienniki zapisywane „usuń i wstaw” w transakcji zamiast po id: nic poza przepisem nie wskazuje na ich id, a to omija `@@unique([recipeId, productId])` przy zamianie produktów między wierszami.
  - Wynik: skrypt `step2.mts` w scratchpadzie, 51/51 (przejścia, niezmienniki, produkt szkic / archiwalny / cudza miara, kcal na granicy 10%, zapis w bazie z zamianą produktów, konflikt statusu, sprzątanie); typecheck, lint, format czyste; web i admin 200.
- [x] 3. **Core:** `ListRecipesForAdmin` (status, grupa, nazwa; `hasArchivedProduct`, `ingredientCount`), `GetRecipeForm` (`recipeId` opcjonalne: przepis z makro na porcję, ostrzeżeniami kcal zamienników, `publicationIssues`, `can`; opcje: grupy oraz produkty opublikowane + już użyte z `selectable`), `CreateRecipe`, `UpdateRecipe`, `PublishRecipe` / `ArchiveRecipe` / `DeleteRecipe`; zod `recipe-input.ts` ze ścieżkami pól; web: `listRecipes` tylko opublikowane, `getRecipeDetails` → `NotFoundError` dla szkicu.
  - Nowe: `ValidationError` (błędy reguł domeny przypisane do pól, np. `ingredients.1.substitutes.0.productId`), obsłużony w adminowym `toFormError`. Tabela przepisów w adminie przeszła na `listRecipesForAdmin` (inaczej szkice by zniknęły). `AppSettingsDto` ma już `substituteKcalTolerancePercent`; **pole w formularzu ustawień i w `UpdateSettings` przenoszę do kroku 7** (razem z UI, bez stanu pośredniego, w którym pole jest wymagane, a formularz go nie wysyła).
  - Poprawka reguły z kroku 2: archiwalny / szkic produktu zostaje tylko **w swojej roli** (składnik, jeśli był składnikiem; zamiennik tego samego składnika), a nie „gdziekolwiek w przepisie”: skrypt wyłapał przeniesienie archiwalnego zamiennika do składników.
  - Wynik: skrypt `step3.mts` 37/37 (walidacja ze ścieżkami, reguły katalogu, pełny cykl statusów, web: szkic 404 / archiwalny tylko z adresu, sprzątanie), `step2.mts` 52/52; typecheck, lint, format czyste; web i admin 200.
- [x] 4. **Admin: lista przepisów** (`/`): kolumny Nazwa (link `/przepisy/<id>`, pod nią „⚠ Ma archiwalny produkt”), Status, Grupy, Czas, Składniki, Kalorie / Białko / Tłuszcze / Węglowodany na porcję (zamiast „B / T / W”, wg lekcji z 2026-11-27); filtry GET `?szukaj=&status=&grupa=` (zła grupa / status = brak filtra), „Dodaj przepis”, komunikat `?usunieto=1`.
  - Przy okazji: statusy (`status.ts`, `StatusBadge`) przeniesione z `features/products/` do wspólnego `features/status/` (`LifecycleStatus`); `WarningIcon` w `@sano/ui`; w nawigacji „Przepisy” zaznaczone też na `/przepisy/…`.
  - Wynik: Playwright `step4.mjs` 18/18 (statusy, ostrzeżenie tylko w jednym wierszu, filtry statusu / grupy / nazwy, złe parametry → 200 bez filtra, produkty po przeniesieniu helperów, konsola bez błędów), zrzut `recipes-list.png`; dane testowe usunięte. Linki do `/przepisy/nowy` i `/przepisy/<id>` dają 404 do kroku 5.
- [x] 5. **Admin: formularz, dane podstawowe** (`/przepisy/nowy`, `/przepisy/<id>`): nazwa, grupy (pola wyboru), czasy, bazowe porcje, kroki i wskazówki (`LineListEditor`: dodaj z fokusem, usuń, ↑/↓); błędy przy polach i wierszach; archiwalny tylko do odczytu; 404 dla złego id; tytuł karty = nazwa.
  - **Składniki w stanie formularza od początku:** zapis zastępuje je w całości, więc formularz zawsze wysyła pełną listę (ukryte pole `ingredients` z JSON; zły JSON → błąd pola, nie pusta lista). Na razie podgląd tylko do odczytu, edytor w kroku 6.
  - Wspólne: `BackLink` (`features/navigation/`), `ingredientLabel` (podgląd wiersza bez przeliczeń: gramy + nazwa miary).
  - Wynik: Playwright `step5.mjs` 25/25 (błędy pól, wartości zostają po błędzie, szkic z grupami / krokami / wskazówką, edycja opublikowanego: kolejność kroków i porcje zapisane, **składniki i zamiennik przetrwały zapis**, opublikowany bez kroków → komunikat i brak zapisu, archiwalny bez formularza, 404, konsola czysta); zrzuty `recipe-new-errors.png`, `recipe-edit.png`, `recipe-archived.png`; dane testowe usunięte.
- [x] 6. **Admin: formularz, składniki i zamienniki** (`IngredientsEditor`): blok na składnik (produkt / gramy / miara, ↑ ↓ Usuń, „Dodaj zamiennik”), zamienniki wcięte pod spodem z tymi samymi polami; lista produktów: opublikowane z kcal/100 g, archiwalny tylko w wierszu, który go już ma (oznaczony); miara tylko z miar produktu, zmiana produktu czyści miarę; nowy składnik z fokusem. Po zapisie: „Na porcję” (Kalorie / Białko / Tłuszcze / Węglowodany) i ostrzeżenie kcal zamiennika (znika po zmianie wiersza, bo nieaktualne).
  - **Poprawka przy okazji (też formularz produktu):** React 19 resetował formularz po akcji i `<select>` wracały wizualnie do wartości początkowych, choć stan miał nowe (po błędzie walidacji ekran ≠ to, co wyśle zapis). Wysyłka przez `submitWithoutReset` (`onSubmit` + `startTransition`), `action` zostaje dla wysłania przed hydratacją. Lekcja w `lessons.md`.
  - **Korekta użytkownika (2026-11-30): makro i ostrzeżenia kcal na żywo, nie po zapisie** (zmienia odpowiedź na pytanie 3). Domena: `nutritionPerServing(wiersze, porcje)` (ta sama reguła co `scaleRecipe`), `checkSubstituteKcal` przyjmuje wartości na 100 g zamiast produktu. Core: klienckie wejście `@sano/core/preview` (tekst z pól → liczby → domena); z `RecipeEditDto` znikają `nutritionPerServing` i `kcalCheck`, `RecipeFormDto` ma `substituteKcalTolerancePercent`. Admin: „Na porcję (bez zamienników)” w edytorze składników, też dla nowego przepisu; niepełne wiersze pomijane z informacją; zła liczba porcji → komunikat. Test `live.mjs` 14/14 (m.in. lista przepisów z serwera = podgląd z klienta: 227 kcal), `step6.mjs` 24/24, `step5.mjs` 25/25.
  - Wynik: Playwright `step6.mjs` 24/24 (dodawanie, miary produktu, zapis i odczyt, makro 196 kcal = 97 × 1,2 + 260 × 0,305, ostrzeżenie 70% przy progu 10% i jego zniknięcie, czyszczenie miary, kolejność z zamiennikiem, błędy wierszy, wartości list po błędzie, archiwalny zamiennik zostaje tylko w swoim wierszu, miara w formularzu produktu po błędzie); `step5.mjs` 25/25 po zmianach; web: szkic niewidoczny, po publikacji lista i strona z nowymi składnikami; zrzuty `recipe-ingredients.png`, `recipe-ingredients-errors.png`; dane testowe usunięte.
- [x] 7. **Admin: status przepisu i powiązania:** pod formularzem sekcja „Status” (`RecipeStatusActions`): Opublikuj… / Archiwizuj… / Usuń szkic… z potwierdzeniem w `<details>`, jedna akcja `changeRecipeStatusAction` z `op`; niepełny szkic pokazuje listę braków zamiast „Opublikuj”; usunięcie → `/?usunieto=1`. Potwierdzenia (`Confirm`, `OpButton`, `StatusMessage`) przeniesione z produktu do `features/status/status-controls.tsx`. Strona produktu: przepisy jako linki (TODO zamknięte). `/ustawienia`: „Próg ostrzeżenia o kaloriach zamiennika” (`UpdateSettings` wymaga obu progów), formularz przez `submitWithoutReset`.
  - Decyzja użytkownika (2026-11-30): **produkt może być jednocześnie składnikiem i zamiennikiem innego składnika tego samego przepisu, nie blokujemy.**
  - Wynik: Playwright `step7.mjs` 23/23 (braki zamiast publikacji, usunięcie szkicu, web: szkic niewidoczny → po publikacji na liście i pod adresem → po archiwizacji poza listą, ale pod adresem; archiwalny tylko do odczytu bez przycisków; próg: pusty i 200 → błędy pola, 60% zmienia ostrzeżenie na żywo, powrót do 10%; link produkt → przepis), `step7-products.mjs` (publikacja i usunięcie produktu po przeniesieniu potwierdzeń); zrzut `settings.png`; dane testowe usunięte, ustawienia 15% / 10%.
- [x] 8. **Dokumentacja i domknięcie:** architecture (cykl życia, reguły zapisu i katalogu, zapis agregatu, podgląd na żywo, progi), lint, typecheck, format, `next build` obu aplikacji z błędnym `DATABASE_URL` (Turbopack, `pnpm build`), `/review`.
  - **Review (2026-11-30), poprawione:**
    - B1: zmiana statusu (przepis **i produkt**) zapisuje sam status (`changeStatus(id, from, to)`), nie cały agregat, więc nie nadpisuje równoległej edycji.
    - R1: wersjonowanie zapisu przepisu po `updatedAt` (`Recipe.version`, ukryte pole `version`, `where updatedAt`), bez migracji; zapis ze starej karty → „zmienił się w międzyczasie”; klucz formularza = wersja.
    - R2 (decyzja użytkownika: blokujemy): publikacja wymaga samych opublikowanych produktów (`recipePublicationIssues` w domenie), braki „Wymień archiwalny produkt „X”” w sekcji Status; `publish()` przez `Recipe.create` (pełne reguły).
    - R3: brak pola `ingredients` → błąd, nie pusta lista. R4: krok / wskazówka ≤ 1000 znaków (domena, zod, `maxLength`). R5: błędy list zamienników i wiersza widoczne, przyciski „Dodaj” znikają po limicie (limity z core). R6: `useRowErrors` chowa błędy wierszy po przesunięciu / usunięciu.
    - R7 (decyzja użytkownika: opcja A, reguła zostaje): komunikat „Składnik się zmienił, a zamiennik „X” jest zarchiwizowany: wybierz inny zamiennik”.
    - Drobne: komentarze, szkielety z `role="status"`, `LISTED_RECIPE_STATUS` w domenie, usunięte nieużywane pola DTO (`AmountDto.nutrition`, `difference`, `imageUrl` w edycji) i eksporty, `aria-live` tylko na wartościach makro, ostrzeżenie kcal z `role="status"`, „Ma archiwalny produkt” poza `th`, archiwizacja ostrzega o niezapisanych zmianach.
  - Wynik: `review-fixes.mts` 17/17, `review-ui.mjs` 12/12 (dwie karty, brak pola, R6, limity, R2, tabela), regresja: `step5` 25/25, `step6` 24/24, `live` 14/14, `step7` 23/23; lint, typecheck, format czyste.

## Pliki

- baza: `schema.prisma`, migracja `*_recipe_status`, `seed.ts`
- domena: `recipes/{recipe.ts,recipe-repository.ts,substitute-kcal.ts}`, `settings/app-settings.ts`, `index.ts`
- core: `application/recipes/{admin-recipes.ts,recipe-input.ts,save-recipe.ts,change-recipe-status.ts,dto.ts,list-recipes.ts,get-recipe-details.ts}`, `application/settings/*`, `infrastructure/prisma/{prisma-recipe-repository.ts,mappers.ts}`, `container.ts`, `index.ts`
- admin: `src/app/{page.tsx,przepisy/nowy/page.tsx,przepisy/[id]/page.tsx}`, `src/features/recipes/*` (lista, formularz, edytor składników, akcje, status), `src/features/products/product-details.tsx`, `src/features/settings/*`
- web: bez zmian w UI (filtr statusu w use case'ach)
- docs: `docs/architecture.md`, `tasks/todo.md`

## Ryzyka

- **Największy formularz w projekcie** (zagnieżdżone listy: składniki → zamienniki). Dzielę go na kroki 5 i 6; stan formularza w kliencie, ścieżki błędów z zod do konkretnego wiersza.
- **Zapis agregatu po id:** składniki i zamienniki aktualizowane po id (jak miary produktu), żeby nie gubić powiązań; `@@unique([recipeId, productId])` przy zamianie produktów między wierszami da ten sam problem co B1 przy miarach (zmiana produktu w wierszu = nowy składnik z nowym id).
- **Edycja opublikowanego przepisu** (pytanie 1) zmienia makro w planach dni użytkowników, które go zawierają (planów jeszcze nie ma, ale będą).
- **Lista wyboru produktów** przy setkach produktów będzie niewygodna; na MVP natywny `<select>` (po nazwie), wyszukiwarka później.
- **Web pokazuje tylko opublikowane:** ekran przepisu dla szkicu musi dawać 404 (nie wyciek szkiców pod zgadniętym adresem).

## Weryfikacja

- [ ] lint, typecheck, format; `next build` admina i web bez bazy
- [x] migracja: istniejące przepisy `PUBLISHED`, web bez zmian
- [x] skrypty domeny i use case'ów (scratchpad)
- [x] Playwright: pełny przepływ w adminie (szkic → składniki i zamienniki → publikacja → archiwizacja / usunięcie szkicu), web widzi tylko opublikowane, ostrzeżenie zamiennika i zmiana progu, link z produktu
- [ ] zrzuty 1280 px: lista, formularz, formularz z błędami

## Pytania (odpowiedź 2026-11-30: wszystkie propozycje przyjęte)

1. **Edycja opublikowanego przepisu:** czy opublikowany przepis można edytować (poprawka gramatury, kroków)? Proponuję **tak** (inaczej niż produkt: przepis nie jest „budulcem” innych danych, a poprawki w treści są częste). Archiwalny tylko do odczytu, jak produkt.
2. **Archiwalny przepis w web:** niewidoczny na liście i w „Zmień przepis”. Ekran przepisu pod bezpośrednim adresem: proponuję **dostępny** (stare plany dni będą do niego linkować), szkic zawsze 404. Zgoda?
3. **Makro w formularzu:** proponuję **po zapisie** (liczone na serwerze, jak ostrzeżenie kcal produktu). Na żywo w trakcie wpisywania wymagałoby domeny w kliencie admina.
4. **Wymagania przy publikacji:** szkic może być niepełny; publikacja wymaga co najmniej jednego składnika i jednego kroku. OK?
5. **Prosty format kroków** (z architecture.md): na MVP zwykły tekst w kroku (bez pogrubień i list). OK?

---

# Zakończone: CRUD grup przepisów (2026-11-30)

- Grupy to **etykiety**: przepis ma co najmniej jedną i może mieć kilka (`RecipeGroupMember`); bez kolejności (po nazwie, liczby rosnąco). Wersja 1 (kolejność ↑/↓, jedna grupa) cofnięta po decyzji użytkownika; obie migracje zostają w historii.
- `/grupy` na wspólnym `DictionaryEditor` (też `/miary`), kosz jako ikona (`TrashIcon`), usunięcie używanej grupy z potwierdzeniem; blokada, gdy przepis zostałby bez grupy (atomowo w transakcji).
- Web: przepis w sekcji każdej swojej grupy (lista tymczasowa do planu dnia), grupy po przecinku na ekranie przepisu.
- Review: B1–B3, R1–R3, R6, S1–S6 poprawione; R4 (unikalność nazwy bez rozróżniania wielkości liter w bazie) dług; R5 migracje zostają.

# Zakończone: CRUD produktów w adminie + słownik miar + ustawienia (2026-11-30)

Szczegóły modelu: docs/architecture.md (Product, MeasureUnit, AppSettings). Wzorzec formularzy i Server Actions: docs/conventions.md.

## Decyzje

- **Status produktu tylko do przodu:** szkic → opublikowany → archiwalny (2026-11-27). Edytować i usuwać można tylko szkic. Opublikowany jest zamrożony: poprawka to nowy produkt i archiwizacja starego. Archiwalny jest tylko do odczytu i nie da się go przywrócić, ale zostaje w istniejących przepisach.
- **Przepisy też dostaną status** (w CRUD przepisów).
- **Słownik miar** (2026-11-30): w słowniku sama nazwa, waga przy produkcie, strona `/miary` bez statusów.
- **Kontrola kcal:** ostrzeżenie (4/9/4) z progiem w ustawieniach (domyślnie 15%). Różnice poniżej 10 kcal pomijamy.
- **Ustawienia** jako klucz–wartość (`AppSetting`), wartości domyślne w domenie.
- **Adresy:** `/produkty`, `/produkty/nowy`, `/produkty/<id>`, `/miary`, `/ustawienia`.

## Kroki (wszystkie zrobione)

- [x] 1. Migracja `product_status_and_settings`: istniejące produkty `PUBLISHED`, tabela `AppSetting`.
- [x] 2. Domena: statusy, niezmienniki, `checkKcalConsistency`, `AppSettings`; repozytoria Prisma.
- [x] 3. Core: use case'y produktów i ustawień, `ConflictError`, liczby z przecinkiem w zod.
- [x] 4. Admin: nawigacja, lista z filtrem statusu i wyszukiwarką; sortowanie nazw po polsku (kolacja bazy `en_US.utf8`).
- [x] 5. Formularz produktu (`useActionState`, błędy przy polach, ostrzeżenie kcal, widok tylko do odczytu).
- [x] 5a. Słownik miar: migracja `measure_units` napisana ręcznie (id miar i powiązania w przepisach bez zmian), `/miary`, lista wyboru w formularzu, `formatCount`.
- [x] 6. Przyciski statusu z potwierdzeniem w `<details>` (jedna akcja z polem `op`), wariant `danger`.
- [x] 7. `/ustawienia` z progiem kcal.
- [x] 8. Dokumentacja, build obu aplikacji bez bazy, `/review`.

## Weryfikacja

- [x] lint, typecheck, format; `next build` admina i web z błędnym `DATABASE_URL`
- [x] migracje na bazie deweloperskiej (statusy, te same id 14 miar, 12 powiązań w przepisach)
- [x] skrypty domeny i use case'ów (scratchpad), Playwright: lista, formularz, słownik, statusy, ustawienia, przepis w web
- [x] zrzuty 1280 px i 390 px

## Review (2026-11-30)

Poprawione:

- B1: zmiana miary w wierszu to nowa miara z nowym id (zamiana miar między wierszami nie łamie unikalności w trakcie zapisu);
- R1: `error.tsx` i `not-found.tsx` w adminie;
- R2: zapis i usunięcie produktu tylko przy niezmienionym statusie w bazie (inaczej „odśwież stronę”);
- R3: niezmiennik na powtórzone id miary;
- R4: wyścigi przy usuwaniu → czytelne błędy zamiast 500;
- R5: `Product.restore` do odczytu z bazy (pełne reguły tylko przy zapisie);
- R6: migracja `measure_units` łączy nazwy miar bez rozróżniania wielkości liter i z przycięciem (poprawiona przed wdrożeniem poza dev, lokalna baza postawiona od nowa przez `migrate reset`);
- R7–R10: pusta wartość ustawienia, odczyt słownika tylko dla szkicu, martwe liczniki miar, seed czyści ustawienia;
- S1–S8: `formatPercent`, `canBePublished` / `canBeArchived`, wyjątek application → presentation opisany, „poniżej 10 kcal” zgodne z kodem, błąd powtórzonej miary przy wierszu, szkielety z `role="status"`, komunikat po zmianie nazwy miary, wyjątek 36 px dla admina w konwencjach.

Pominięte: S9 (drobne: sortowanie w miejscu, nazwy w tytułach kart, UUID wielkimi literami).

---

## Zakończone: wspólny theme (ADR 003)

- [x] `packages/ui`: `theme.css` (tylko jasny, paleta zeszytu z kontrastem AA), fonty (Bricolage Grotesque, Atkinson Hyperlegible Next)
- [x] Komponenty: `NotebookHeader`, `MarginList`, `Button`/`buttonStyles`, `SkipLink`
- [x] Web i admin na theme (lista bez kart, gęsta tabela w adminie), wspólny 3-linijkowy `globals.css`
- [x] Przegląd `web-design-guidelines`: 18 poprawek (aria-labelledby, hover, skip link, theme-color, formatery Intl + twarde spacje)
- [x] Dokumentacja: ADR 003, sekcja UI w `docs/conventions.md`, `packages/ui/CLAUDE.md`
- [x] Hydration mismatch od rozszerzenia przeglądarki: `suppressHydrationWarning` tylko na `<html>`

---

# Zakończone: szczegóły przepisu w web (2026-11-27)

Status: **zakończone** (decyzje 2026-11-27: porcje w URL przeliczane na serwerze, adresy po polsku, pogrubienia w krokach później). Komponenty brać z `@sano/ui` (`NotebookHeader`, `MarginList` dla kroków, `buttonStyles` dla licznika porcji), liczby z `@sano/core/format` (`formatServings` do dodania).

## Cel

Ekran przepisu w `apps/web` pod adresem `/przepisy/[id]`, na który prowadzą karty z listy. Ekran pokazuje:

- nagłówek z nazwą, grupą, czasem przygotowania i czasem łącznym;
- makro na jedną porcję (kcal, B, T, W);
- licznik porcji „− N +”, który przelicza składniki, ich miary domowe i zamienniki;
- listę składników w formacie „2 x sztuka (320 g)” z makro na 100 g; zamienniki są w rozwijanym podglądzie, bez wyboru;
- kroki „Jak to zrobić?” i wskazówki.

Bez planu dnia, ulubionych, ocen i notatek (osobne zadania). Mobile-first.

## Decyzja: jak działa licznik porcji

Proponuję, żeby liczba porcji była w URL (`/przepisy/<id>?porcje=4`), a przycisk +/− był zwykłym linkiem. Serwer przelicza przepis przez istniejący use case `GetRecipeDetails`.

- Zalety: zero logiki przeliczeń w przeglądarce (zgodnie z zasadą „przeliczenia tylko w domenie”), działa bez JS, adres można udostępnić.
- Koszt: każde kliknięcie to zapytanie do serwera (w sieci lokalnej to ułamek sekundy). Linki z `replace` i `scroll={false}`, żeby nie zaśmiecać historii i nie skakać na górę strony.
- Alternatywa: stan w przeglądarce i przeliczanie po stronie klienta. Szybsze, ale wymaga przeniesienia logiki domeny do bundla klienta, więc odrzucam.

## Plan

- [x] 1. **Core:** formater `formatServings(n)` z polską odmianą (1 porcja, 2–4 porcje, 5+ porcji, 12–14 porcji) w `@sano/core/format`. Weryfikacja skryptem na liczbach 1–25.
- [x] 2. **Web, trasa:** `src/app/przepisy/[id]/page.tsx` według wzorca z dokumentacji Next 16: `params` i `searchParams` jako Promise, odczytywane w `<Suspense>`. Do tego `not-found.tsx` dla trasy.
- [x] 3. **Web, ładowanie danych:** funkcja `loadRecipe(id, porcje)`, która woła `getCore().getRecipeDetails` i zamienia `NotFoundError` oraz niepoprawne id na `notFound()`. Niepoprawne `?porcje` (np. `abc`, `0`, `99`) jest ignorowane i wtedy obowiązuje bazowa liczba porcji.
- [x] 4. **Web, komponenty** w `src/features/recipes/` (Server Components, bez `"use client"`):
  - `RecipeFacts` (nazwa i grupa są w `NotebookHeader`): czasy, makro na porcję; zdjęcie dopiero z uploadem w adminie (bez placeholdera);
  - `ServingsStepper`: linki −/+, zablokowane na granicach 1 i 20;
  - `IngredientList`: składnik, ilość i makro na 100 g; zamienniki w `<details>` (natywne rozwijanie, bez JS);
  - `RecipeSteps`: lista numerowana kroków oraz wskazówki.
- [x] 5. **Web, lista:** karty na stronie głównej linkują do `/przepisy/<id>`.
- [x] 6. **Weryfikacja:** typecheck, lint, `next build` (bez bazy), ręczne sprawdzenie przez curl i w przeglądarce (lista do szczegółów, +/−, 404).

## Pliki

- nowe: `apps/web/src/app/przepisy/[id]/page.tsx`, `apps/web/src/app/przepisy/[id]/not-found.tsx`, `apps/web/src/features/recipes/{load-recipe.ts,recipe-details.tsx,recipe-facts.tsx,servings-stepper.tsx,ingredient-list.tsx,recipe-steps.tsx}`
- zmiany: `apps/web/src/features/recipes/recipe-list.tsx` (link), `packages/core/src/presentation/format.ts` (`formatServings`)
- bez zmian: domena, baza, use case `GetRecipeDetails` (już zwraca wszystko, czego potrzeba)

## Ryzyka

- **Cache Components:** `params` i `searchParams` to dane czasu żądania. Muszą być odczytywane w `<Suspense>`, inaczej build zgłosi blokującą trasę. Trzymam się wzorca z dokumentacji (`params.then(...)` w Suspense).
- **`notFound()` w Suspense:** musi być wywołane w ścieżce renderowania (w komponencie, który robi `await`), a nie w niezłapanej obietnicy. Przy Cache Components powłoka startuje z HTTP 200 (docs: loading.md#status-codes), więc 404 nie dostaniemy: Next renderuje `not-found.tsx` + `noindex`. Za VPN to akceptowalne. Sprawdzamy, że widać stronę not-found, a nie błąd.
- **Zaokrąglanie miar:** `formatMeasure` zaokrągla do 0,5, więc np. 1,33 sztuki pokaże się jako „1,5 x sztuka (213 g)”. Gramy są zawsze dokładne. Do oceny na żywo.

## Weryfikacja

- [x] `pnpm typecheck` i `pnpm lint` czyste; `next build` z błędnym `DATABASE_URL` przechodzi
- [x] `/przepisy/<id>` zwraca 200; dla 1 i 4 porcji gramy przeliczone poprawnie (porównanie z wynikiem use case'a z kroku 4 scaffoldu)
- [x] zamienniki widoczne po rozwinięciu i przeliczone na porcje, makro na porcję się nie zmienia
- [x] `?porcje=abc|0|99` → bazowa liczba porcji, bez błędu; nieistniejące lub niepoprawne id → strona not-found (HTTP 200 + noindex, patrz Ryzyka)
- [x] przejście z listy na szczegóły działa

Przegląd `reviewer` (2026-11-27): brak błędów. Poprawione: R2 (`role="link"` na wyłączonym przycisku), R4 (`notFound()` tylko przy błędzie `recipeId`), R5 (`generateMetadata` + React `cache`, tytuł „%s · Sano”), S1 (`size: "icon"` w `buttonStyles`), S2 (licznik czytany raz, `<output>` bez `aria-live`), S3 (link powrotu 44 px), S4 (klucz wskazówek), S5 (bez pustej sekcji kroków), S6 (docstring). R1 (szkielet przy −/+) niepotwierdzone w Playwright: dev na `localhost` i build produkcyjny trzymają stary widok, scroll, fokus i otwarte `<details>`. Odłożone: S7 (id sekcji) i S8 (nazwa `Amount`) przy planie dnia; R3: decyzja (b), UI bez zmian, zamienniki porównujemy na 100 g; poprawiony `docs/architecture.md`.

## Pytania

1. Liczba porcji w URL, przeliczana na serwerze (moja rekomendacja), czy stan w przeglądarce?
2. Adres po polsku (`/przepisy/<id>?porcje=4`) czy po angielsku (`/recipes/<id>?servings=4`)? Rekomenduję polski, bo UI jest po polsku.
3. Kroki przepisu: na Twoim zrzucie mają pogrubienia (np. **200°C**). Na razie zostawiam zwykły tekst. Czy w przyszłości dodać prosty markdown (tylko `**pogrubienie**`) w krokach i wskazówkach? To osobne zadanie, bo dotyczy też admina.

---

Ostatnie zakończone: **scaffold monorepo** (2026-11-26), szczegóły niżej.

## Zakończone: scaffold monorepo

- [x] Decyzje: pnpm, Prisma, Tailwind, DDD, bez testów w MVP (ADR 001)
- [x] Root: pnpm workspace, `tsconfig.base.json`, prettier, `.env.example`, porty 7410/7411/7432
- [x] `packages/domain`: shared kernel, konteksty catalog / recipes / meal-planning, `scaleRecipe`
- [x] `packages/db`: schemat Prisma 7, migracje `init` i `substitutes_preview_only`, seed (3 własne przepisy)
- [x] `packages/core`: `ListRecipes`, `GetRecipeDetails`, `ListRecipeGroups`, repozytoria Prisma, formatery
- [x] `apps/web`: lista przepisów (7410)
- [x] `apps/admin`: tabela przepisów (7411), ta sama baza co web
- [x] Docker Compose: postgres, migrate, web, admin (wspólny Dockerfile)
- [x] Hook prettiera, komendy i zasady w CLAUDE.md

Weryfikacja: lint i typecheck czyste, `next build` bez dostępu do bazy, `docker compose up` stawia całość i obie aplikacje pokazują przepisy z bazy.

## Kolejne zadania (propozycja kolejności)

- [x] Web: szczegóły przepisu (porcje +/-, składniki z miarami, zamienniki w podglądzie, kroki, wskazówki)
- [x] Web: plan dnia, część A (profil, szablon, tydzień i plan wybranego dnia z wyborem przepisu): zakończone 2026-12-02.
- [x] Web: plan dnia, część B: stany Zjedzony / Pomiń z cofnięciem, pełne podsumowanie kcal (spożyte / cel, zaplanowane, makro), 1 porcja na posiłek — 2026-12-02 (do review i commita).
- [x] (2026-12-10, sekcje przepisu: plan na górze pliku) Jeśli przepis zawiera sos wydzielic osobą sekcje na składniki i przygotowanie. Porcje liczą sie z głownej liczby
- [x] (2026-12-10, odwołania do składników w krokach: plan na górze pliku) W opisie przygotowania zróbmy możliwość dodania "referencji" do skladnika (rowniez zammiennika) wraz z ilościa, poniewaz niektóre potrawy wykorzystują np. troche oleju do jednej rzeczy + smazenia
- [x] (2026-12-15, zamknięte bez zmian: zod pokazuje reguły składników przy wierszach przed odwołaniami, patrz plan „linki z formularzy”) Odwołania w krokach (review S7, 2026-12-10): błędy odwołań w krokach zgłaszane są przed regułami składników z `Recipe.create` (np. „ten sam produkt dwa razy w części”); rozważyć łączenie obu zestawów błędów w jednym `ValidationError`.
- [x] (2026-12-15, seed sprawdza odwołania `checkStepReferences`, plan „linki z formularzy”) Odwołania w krokach (review S8): seed zamienia odwołania własnym, uproszczonym parserem (`stepTokens`) i nie sprawdza sumy; rozważyć `checkStepReferences` w seedzie (seed nie importuje core, ale może domenę).
- [ ] Po MVP, testy domeny (review S9): `recipe-step.ts` jako pierwszy kandydat (reszta z ułamkami, kilka reszt, zepsute i zbyt długie znaczniki, sekcja „Główna”, nazwa z „: 650”).
- [ ] Po MVP: przepisać stare testy Playwright `web-step5`–`web-step9` (sprawdzają porcje − N + w planie, usunięte 2026-12-02).
- [ ] Po MVP: unikalność nazwy profilu bez rozróżniania wielkości liter w bazie (indeks na `lower(name)`, zmiana schematu do akceptacji; dziś pilnuje tylko use case, review A, D3, 2026-12-02)
- [x] (2026-12-04, Sheriff + `no-restricted-imports`, ADR 007) Lint dla `packages/core` i `packages/domain` z regułami kierunku zależności (`application/**` nie importuje `infrastructure/`, `composition/`, `@sano/db`; domena nie importuje core ani db), zgodnie z zasadą „krytyczne reguły → lint” (review refaktoru core, D6, 2026-12-01)
- [x] (2026-12-14, lista zakupów: plan na górze pliku, ADR 010) Po MVP: lista zakupów z planu (suma składników z wybranych dni, przeliczona na porcje)
- [x] (2026-12-03) Admin: ostrzeżenie kcal produktu na żywo w formularzu (przez `@sano/core/preview`, jak makro i zamienniki w przepisie), zamiast dopiero po zapisie na stronie produktu. Zgodnie z lekcją UI „wartości liczone z pól pokazuj na żywo” (ustalone 2026-12-02).
- [ ] Po MVP: admin, lista przepisów oznacza przepisy z zamiennikiem, którego kcal odbiega od składnika ponad próg (jak „Ma archiwalny produkt”). Wymaga liczenia ostrzeżenia na serwerze, dziś liczy je tylko podgląd w przeglądarce (ustalone 2026-12-02).
- [ ] Po MVP: web, usuwanie profilu razem z jego planami dni (kaskada w schemacie już jest), z potwierdzeniem skutków (ustalone 2026-12-02).
- [x] Admin: CRUD produktów (makro na 100 g, miary domowe ze słownika, cykl życia, ustawienia) — 2026-11-30
- [x] Admin: CRUD grup przepisów (etykiety, wiele na przepis) — 2026-11-30
- [x] Admin: CRUD przepisów (składniki, zamienniki, kroki, wskazówki) — 2026-11-30, commit ab0e7ba. Zdjęcie osobno (niżej). Ustalone przy CRUD produktów:
  - przepis też ma status szkic / opublikowany / archiwalny, a web pokazuje tylko opublikowane (zmiana schematu, wcześniejsze przepisy → opublikowane, jak przy produktach);
  - jako składnik i zamiennik można wybrać tylko opublikowany produkt (`Product.isAvailableForNewRecipes()`), także przy edycji istniejącego przepisu;
  - przepis z archiwalnym produktem oznaczony na liście w adminie (podpowiedź: dodaj zamiennik), a na stronie produktu link do edycji przepisu (TODO w `product-details.tsx`);
  - miara składnika wybierana z miar danego produktu (`HouseholdMeasure`);
  - grupy przepisu: wybór wielu z `/grupy`, co najmniej jedna (`Recipe.groupIds`, ustalone w CRUD grup 2026-11-30).
- [ ] Admin: operacja masowa „podmień archiwalny produkt na wybrany z listy” we wszystkich przepisach (decyzja 2026-11-30; po CRUD przepisów)
- [x] (2026-12-09, commit c4b34e5, ADR 008: Garage S3) Zdjęcie potrawy (2026-11-27): upload w adminie, wyświetlanie na ekranie przepisu (nad faktami) i miniatura na liście. Schemat ma już `Recipe.imageUrl`. Do ustalenia: wolumen współdzielony vs MinIO (docs/architecture.md#integracje-zewnętrzne), serwowanie przez Route Handler, `next/image` z rozmiarami pod telefon. Seed bez zdjęć, więc UI musi działać też bez nich.
- [x] Admin: ustawienia aplikacji w bazie + ekran „Ustawienia” (zrobione w CRUD produktów: próg kcal produktów). Próg kcal zamienników (domyślnie 10%) dojdzie jako kolejny klucz w `AppSettingsValues` razem z ostrzeżeniem zamiennika.
- [x] Admin (2026-11-30, w CRUD przepisów, na żywo przez `@sano/core/preview`): ostrzeżenie w formularzu zamiennika, gdy kcal odbiega od oryginału o więcej niż próg z ustawień (reguła w `packages/domain`, próg jako parametr)
- [x] PWA (ręczny SW, bez Serwista) + HTTPS przez `tailscale serve` (ADR 009): zakończone 2026-12-09, commit 1fbc151
- [x] (2026-12-18, ADR 011, przed commitem) Tryb offline dla zapisanego tygodnia + synchronizacja z bazą (2026-11-27). Zależy od PWA i planu dnia. Zakres do ustalenia przy planowaniu:
  - co trafia do pamięci urządzenia: plan tygodnia, przepisy z tego planu, produkty z makro (IndexedDB);
  - co można zmieniać offline (np. Zjedzony / Pomiń, porcje, wybór przepisu) i jak to kolejkować do wysłania po powrocie sieci;
  - konflikty, gdy ten sam dzień zmieniono na dwóch urządzeniach (np. ostatni zapis wygrywa, znacznik `updatedAt`);
  - konsekwencja: przeliczanie porcji offline wymaga `@sano/domain` w bundlu klienta. Domena jest czysta, więc to możliwe, ale zmienia decyzję „porcje w URL, liczone na serwerze” ze szczegółów przepisu. Potrzebny ADR.

## Dług techniczny

- [ ] Migawka offline (`GetOfflineSnapshot`): 14 × `day.get` po kolei, każdy z odczytem profilu, przepisów i produktów. Dziś ~200 ms, ale liczy się po każdej akcji i każdym sygnale `LiveRefresh` na każdym połączonym urządzeniu. Jeden odczyt profilu, przepisów i produktów na całą migawkę (review trybu offline S9, 2026-12-18).
- [x] (2026-12-15, nowa karta + odświeżenie listy po powrocie, plan „linki z formularzy”) Admin: linki wyprowadzające z formularzy gubią niezapisane pola: `/miary` w `product-form.tsx`, `/grupy` w `recipe-form.tsx`, `/produkty` w `ingredients-editor.tsx`. Do wyboru: nowa karta (`target="_blank" rel="noopener"`) albo sam tekst (review ostrzeżenia kcal, R1, 2026-12-03).
- [x] Po MVP: tekst „4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu” w `kcal-warning.tsx` powtarza `KCAL_PER_GRAM` z domeny; wyeksportować stałą i składać tekst z niej (review S4, 2026-12-03). Zrobione 2026-12-15: `formatKcalPerGram()` w `@sano/core/format`.
- [x] Obraz `migrate` ~2 GB: odchudzić (np. `pnpm deploy` tylko `@sano/db`). Zrobione 2026-12-16: 836 MB (ADR 002)
- [x] Sprawdzić migracje na pustej bazie: `prisma migrate reset` 2026-11-30, wszystkie 4 migracje i seed przechodzą
- [x] `next.config.ts` zduplikowany w web i admin: wydzielić przy trzeciej kopii (`globals.css` już wspólny przez `@sano/ui`). Zrobione 2026-12-15 wcześniej, przy dwóch kopiach: `scripts/next-config-base.ts`
- [ ] Zdjęcia: sprzątanie osieroconych plików w buckecie (po nieudanym usunięciu i po `pnpm db:seed`, który czyści bazę, ale nie bucket): skrypt, który listuje bucket i usuwa nazwy bazowe, na które nie wskazuje żaden przepis (review zdjęć R9, 2026-12-09).
- [ ] Zdjęcia, na później (uwaga użytkownika 2026-12-09): przemyśleć optymalizację przechowywania zdjęć na własnym serwerze (np. miejsce na dysku, mniej wersji, jakość WebP, AVIF). Zostajemy przy Garage.
- [ ] Zdjęcia, opcjonalnie: wycięcie `sharp` z obrazu web (`outputFileTracingExcludes`), web go nie ładuje, a pliki zajmują miejsce (krok 9 zdjęć).
- [ ] Zdjęcia: `srcSet` przy zdjęciu węższym niż 1600 px deklaruje 960w/1600w dla mniejszych plików; dokładne szerokości wymagają zapisania wymiarów (review R7, opis w ADR 008).
- [ ] Zdjęcia, do przemyślenia: szerokości wersji (192/480/960/1600) to decyzja prezentacji, a leżą w domenie (`recipe-image.ts`); przenieść do `core/presentation` (review S4).
