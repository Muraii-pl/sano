# Tryb offline: plan i zakupy bez sieci

Dotyczy tylko aplikacji web (telefon). Telefon trzyma kopię danych profilu (migawkę) i kolejkę zmian, a po powrocie sieci wysyła je na serwer (ADR 011).

## Po co

Plan i listę zakupów używa się tam, gdzie zasięgu często nie ma: w kuchni z telefonem w trybie samolotowym, w sklepie w hali bez zasięgu, w domu przy wyłączonym serwerze albo bez połączenia z VPN. Wcześniej bez sieci była tylko strona „Brak połączenia”, więc plan był niedostępny dokładnie wtedy, gdy był potrzebny ([decyzja 14](../decyzje.md)).

Offline użytkownik widzi plan tygodnia i dnia, przepisy z planu (z licznikiem porcji) i swoje listy zakupów, a robi dwie rzeczy, które robi się „w biegu”: oznacza posiłek jako zjedzony albo pominięty i odhacza produkty w sklepie. Resztę zmienia po połączeniu. Zmiany zapisują się później i nic nie przepada po cichu: konflikt kończy się komunikatem.

Tryb ma być uczciwy co do danych: widok zawsze mówi, z kiedy są dane („Bez połączenia · dane z 17.12, 14:05”). Dlatego odrzucono pokazywanie zapisanych stron (cache), które udawałyby aktualny plan.

## Reguły

| Reguła                                                                                                                                                                                                                                                                                                                                                                                            | Dlaczego biznes tego chce                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline widać dane z ostatniej wizyty online: bieżący i następny tydzień (14 dni) wybranego profilu, przepisy z tych dni i z list zakupów oraz własną i udostępnione listy. Wystarczy jedna wizyta online z profilem (ADR 011 pkt 1–3)                                                                                                                                                            | Nikt nie ma otwierać przepisów jeden po drugim „na zapas”. Dwa tygodnie pokrywają plan na teraz i zakupy z wyprzedzeniem                                                          |
| Widok offline wygląda jak zwykły i zawsze pokazuje, z kiedy są dane oraz ile zmian czeka na wysłanie („Do wysłania: 2 zmiany.”) (ADR 011 pkt 4, 5)                                                                                                                                                                                                                                                | Nieaktualny plan jest dopuszczalny, byle oznaczony. To powód, dla którego odrzucono cache stron (ADR 009)                                                                         |
| Offline można tylko: Zjedzony, Pominięty, cofnięcie oraz odhaczenie produktu na liście (własnej i udostępnionej). Wybór przepisu, porcje i dni listy, udostępnianie i profil są nieaktywne z podpowiedzią (ADR 011 pkt 6; decyzja użytkownika 2026-12-17)                                                                                                                                         | Wybór przepisu wymagałby w telefonie wszystkich przepisów z grup, a lista zakupów przelicza się z planu na serwerze. Proste zmiany „w biegu” wystarczają, a reszta nie jest pilna |
| Licznik porcji przepisu działa offline i liczy tak samo jak online (domena w telefonie, ADR 011 pkt 7)                                                                                                                                                                                                                                                                                            | Gotowanie bez sieci to główny scenariusz. Licznik działający inaczej niż online mylił by użytkownika, a reguły przeliczeń nadal są w jednym miejscu                               |
| Zjedzony tylko dziś i wstecz także offline. „Dziś” liczy zegar telefonu, a przy wysyłce serwer sprawdza to jeszcze raz własnym zegarem (ADR 011 pkt 4, 10; `packages/domain/src/meal-planning`)                                                                                                                                                                                                   | Reguła planu obowiązuje bez względu na sieć. Offline czas płynie dalej niż „dziś” z migawki, więc nie można go brać z danych                                                      |
| Zmiana stanu posiłku offline przepada z komunikatem, gdy posiłek w międzyczasie zmieniono gdzie indziej albo dzień zapisano z innego szablonu: „Nie zapisano: Obiad pt. 18 gru (zjedzony). W międzyczasie zmieniono to na innym urządzeniu.” (ADR 011 pkt 10)                                                                                                                                     | Ostatni zapis wygrywa po cichu cofałby zmianę drugiej osoby. To ta sama reguła, co dziś przy dwóch kartach, więc zachowanie jest przewidywalne                                    |
| Odhaczenie produktu nie ma konfliktu treści: ostatni zapis wygrywa. Może jednak zostać odrzucone, gdy produktu już nie ma na liście („Tego już nie ma na liście (zmienił się plan). Odśwież stronę.”) albo lista została usunięta lub przestała być udostępniona. Przy chwilowej kolizji zapisu listy wraca jako „spróbuj później” i zostaje w kolejce bez komunikatu (ADR 010, ADR 011 pkt 9–10) | Odhaczenie jest bezwzględne („kupione” albo nie), a kolejna osoba w sklepie poprawia je w sekundę. Komunikat o konflikcie przy zakupach byłby uciążliwy                           |
| Zmiany, których nie da się zapisać (lista już nie istnieje, posiłek z przyszłego dnia), są odrzucone z komunikatem, który zostaje na ekranie, aż użytkownik kliknie „Rozumiem” (ADR 011 pkt 10)                                                                                                                                                                                                   | Użytkownik ma wiedzieć, co nie zostało zapisane, także gdy synchronizacja skończyła się przeładowaniem strony                                                                     |
| Kolejną zmianę tego samego posiłku albo produktu zastępuje poprzednia, a powrót do stanu z serwera usuwa wpis (ADR 011 pkt 8)                                                                                                                                                                                                                                                                     | Do serwera idzie to, co użytkownik chce mieć na końcu, nie historia klikania. Dwa kliknięcia „Zjedzony” i „cofnij” nie dają nic do wysłania                                       |
| Dane zmieniają się u użytkownika od razu, a synchronizacja odbywa się sama: po powrocie sieci, po powrocie do aplikacji albo po „Spróbuj ponownie”. Robi ją strona, nie system telefonu (ADR 011 pkt 9)                                                                                                                                                                                           | Użytkownik nie ma o niczym pamiętać. Systemowa synchronizacja w tle nie działa w Safari na iPhonie, a domownicy tam też korzystają                                                |
| Gdy sieć zniknie na otwartej zwykłej stronie, pojawia się pasek „Brak połączenia” z przyciskiem „Przejdź do trybu offline”. Zwykłe przyciski nie zapisują same do kolejki (ADR 011 pkt 11; decyzja użytkownika 2026-12-17)                                                                                                                                                                        | Prostsze i bezpieczniejsze niż dwa źródła prawdy na jednej stronie. Użytkownik świadomie przechodzi do widoku, który wie, że jest offline                                         |
| Brak zdjęć potraw offline: w ich miejscu grafika „brak zdjęcia” (ADR 011 pkt 12; decyzja użytkownika 2026-12-17)                                                                                                                                                                                                                                                                                  | Zdjęcia to setki KB na tydzień i sprzątanie po zmianie planu, a nie są potrzebne do ugotowania dania                                                                              |
| „Zmień profil” usuwa migawkę poprzedniego profilu z urządzenia. Dane znikają też po otwarciu strony bez profilu (wybór domownika). Niewysłane zmiany tego profilu zostają i wyślą się, gdy profil zostanie znów wybrany (ADR 011 pkt 3)                                                                                                                                                           | Telefon nie ma zostać z cudzym planem po przełączeniu domownika, a użytkownik nie ma tracić zmian, których jeszcze nie wysłał                                                     |
| Zmiany wysyła się tylko dla profilu wybranego w tej chwili na urządzeniu. Inny profil w kolejce czeka (ADR 011 pkt 9)                                                                                                                                                                                                                                                                             | Bez logowania profil to tylko ciasteczko. Serwer nie może zapisać zmian do profilu, którego nikt nie wybrał, a kolejka nie może po cichu trafić do cudzego planu                  |
| Zmiany offline przechodzą przez te same reguły i uprawnienia co online. Endpoint synchronizacji nie daje nowej drogi zapisu (ADR 011, „Konsekwencje”)                                                                                                                                                                                                                                             | Offline nie może obejść reguł planu. Funkcja nie zwiększa też ryzyka braku logowania                                                                                              |

### Ryzyka biznesowe

- **Dane na telefonie.** Plan leży na urządzeniu także po wyjściu z VPN. Bez logowania poziom dostępu jest taki sam jak dziś (każdy w VPN może wybrać profil), ale kopia zostaje po wyjściu z sieci. „Zmień profil” ją usuwa.
- **Safari może usunąć dane po ok. 7 dniach bez otwierania aplikacji.** Wtedy przepada migawka i niewysłane zmiany. Aplikacja prosi o trwałe przechowywanie, ale przeglądarka nie musi się zgodzić. Odpowiedź dla użytkownika: aplikacja pobierze dane od nowa przy następnej wizycie online, a zmiany z kolejki warto wysłać szybko.
- **Konflikt gubi zmianę.** To świadomy kompromis: lepszy komunikat niż po cichu nadpisany stan innej osoby.
- **Telefon z iOS i trwałość nie są sprawdzone długoterminowo.** Test na telefonie (instalowana PWA, tryb samolotowy) zaliczony 2026-12-18, ale 7-dniowe wygasanie danych w Safari jest tylko opisane w ADR, nie zmierzone.

## Przypadki użycia

Operacje fasady web `offline.snapshot` i `offline.sync` pokrywają UC-W21 i UC-W24. UC-W22, UC-W23 i UC-W25 działają w całości w przeglądarce (bez use case'u na serwerze). Pojedynczy przebieg pokazuje diagram:

```mermaid
sequenceDiagram
  participant S as SnapshotRefresher (strona online)
  participant IDB as IndexedDB sano-offline
  participant R as Route Handlery /offline/*
  participant C as getWebCore().offline
  participant V as OfflineApp (strona /offline)
  S->>R: GET /offline/dane (ciasteczko profilu)
  R->>C: snapshot.execute({ profileId })
  C-->>S: OfflineSnapshotDto
  S->>IDB: writeSnapshot (tylko gdy nowsza)
  Note over V,IDB: bez sieci: SW podaje /offline
  V->>IDB: readSnapshot + readOutbox
  V->>IDB: replaceChange (Zjedzony, odhaczenie)
  Note over S,V: sieć wraca
  S->>R: POST /offline/zmiany { profileId, changes }
  R->>C: sync.execute → day.changeState, shopping.setChecked
  C-->>S: results: applied / conflict / rejected / retry
  S->>IDB: settleChanges (usuń wpisy, nanieś applied na migawkę)
```

### UC-W21. Pobranie migawki do pamięci telefonu

- Aktor: domownik z wybranym profilem (robi to strona, użytkownik niczego nie klika). Cel: mieć na urządzeniu aktualną kopię planu, przepisów i list zakupów na wypadek braku sieci.
- Warunki wstępne: zwykła strona z grupy `(app)` otwarta online, profil wybrany (ciasteczko `sano-profile`).
- Scenariusz główny:

1.  `apps/web/src/app/(app)/layout.tsx` renderuje w `<Suspense>` komponent `OfflineDataSync`: `await connection()`, `loadCurrentProfile()`. Z profilem renderuje `SnapshotRefresher` (z `renderedAt = Date.now()`), `SyncProblems` i `ConnectionLost`.
2.  `SnapshotRefresher` zapisuje id profilu w `localStorage` (`sano-offline-profile`, `rememberOfflineProfile`), bo ciasteczko jest `httpOnly` i widok offline go nie odczyta.
3.  Pobranie startuje: przy pierwszym renderze od razu (limit wieku), przy zmianie `renderedAt` po 1 s (`DEBOUNCE_MS`, wymuszone), po powrocie do karty (`visibilitychange`) i po zdarzeniu `online` (limit wieku). Pomija się, gdy `navigator.onLine` jest `false`.
4.  `refreshOnce`: najpierw `syncOutbox` ([UC-W24](#uc-w24-wysłanie-kolejki-zmian-po-powrocie-sieci-synchronizacja)). Jeśli poszła choć jedna zmiana, strona robi `router.refresh()` i kończy (nowy `renderedAt` wymusi pobranie). Gdy serwer nieosiągalny (`offline`), kończy. Bez `force` czyta zapisaną migawkę i pomija pobranie, jeśli ma mniej niż 5 min (`MAX_AGE_MS`) i nie ma `staleAt`.
5.  `fetch("/offline/dane", { cache: "no-store" })` z limitem 15 s → `snapshot-response.ts#offlineSnapshotResponse` → `offline.snapshot.execute`.
6.  `GetOfflineSnapshot` (`packages/core/src/application/meal-planning/offline.ts`): `today` z `Clock`, poniedziałki bieżącego i następnego tygodnia, `day.week` dla obu, `day.get` dla każdego z 14 dni po kolei (wspólna pula połączeń), `shopping.get` (własna i udostępnione), potem `recipesFor`: przepisy z dni i z list, bez szkiców (`isViewableInApp`), z produktami i miarami (`loadProductsFor`) i nazwami grup (`toOfflineRecipeDto`).
7.  Klient odrzuca migawkę innego profilu albo innego `schemaVersion`, inaczej `writeSnapshot` i `navigator.storage.persist()`.

- Scenariusze alternatywne i błędy:
- Bez profilu albo z nieistniejącym (`NotFoundError`, `ZodError`) endpoint zwraca 401 „Wybierz profil”; klient nic nie zapisuje.
- Brak sieci, limit czasu, pełna pamięć: `console.warn`, strona działa dalej (tryb offline to dodatek).
- Wymuszone pobranie w trakcie innego: `pendingForce` powtarza je po zakończeniu trwającego.
- Pobranie wolniejsze od nowszego: `writeSnapshot` nie nadpisuje, gdy zapisana ma późniejsze `fetchedAt` albo `staleAt` jest późniejsze niż chwila wysłania żądania.
- Strona bez profilu (np. po „Zmień profil”): `OfflineDataSync` zwraca `ForgetOfflineProfile`, który usuwa wskaźnik profilu i jego migawkę (kolejka zostaje).
- Wynik: w IndexedDB (magazyn `snapshots`) jest migawka profilu z `fetchedAt`.
- Gdzie: `(app)/layout.tsx` → `features/offline/offline-data-sync.tsx` → `snapshot-refresher.tsx` → `app/offline/dane/route.ts` → `snapshot-response.ts` → `getWebCore().offline.snapshot` → `GetOfflineSnapshot` → `store.ts#writeSnapshot`.

### UC-W22. Przegląd planu, przepisu i listy zakupów bez sieci

- Aktor: domownik bez sieci (tryb samolotowy, brak VPN, wyłączony serwer). Cel: zobaczyć plan dnia i tygodnia, przepis z licznikiem porcji i listy zakupów z ostatniej wizyty.
- Warunki wstępne: wcześniej była wizyta online z profilem (UC-W21) i zainstalowany service worker z zapisaną stroną `/offline` ([UC-W12](interfejs.md)).
- Scenariusz główny:

1.  Nawigacja bez sieci (albo brak nagłówków w 10 s, albo 502/503/504) kończy się podaniem zapisanej `/offline` pod adresem, o który prosił użytkownik (`sw.js#networkOrOffline`).
2.  `app/offline/page.tsx` (statyczna) renderuje `OfflineApp`. Do odczytu adresu przeglądarki (`useOfflineLocation`) pokazuje „Wczytywanie…”.
3.  `offlineProfileId()` z `localStorage`, potem `readSnapshot` i `readOutbox` z IndexedDB. Widok to `withOfflineChanges(migawka, kolejka)`, „dziś” to `todayOnDevice()` (zegar urządzenia).
4.  Ekran wybiera `location.pathname`: `/` → `OfflineDay` (`WeekBar` z `offlineWeek`, `DayPlanView` z `offlineDay`), `/przepisy/<id>?porcje=N` → `OfflineRecipeScreen` (`offlineRecipeDetails`, domena przelicza porcje w telefonie, `RecipeView`), `/zakupy` → `OfflineShopping` (`ShoppingListView`: własna i udostępnione listy).
5.  Nad ekranem `OfflineBanner` („Bez połączenia · dane z 17.12, 14:05”, „Offline oznaczysz posiłki i odhaczysz zakupy. Resztę zmienisz po połączeniu.”, liczba zmian do wysłania, „Spróbuj ponownie”), pod ekranem `TabBar` z adresem offline.
6.  Przejścia (zakładki, linki do przepisu, „Wstecz”) robi `AppLink` przez `history.pushState` i zdarzenie `sano:offline-navigate`. Po przejściu tytuł karty bierze się z `h1`, a fokus trafia na nagłówek.

- Scenariusze alternatywne i błędy:
- Brak wskaźnika profilu, brak migawki, migawka w starym `schemaVersion` albo błąd IndexedDB: `OfflineNotice` („Brak połączenia”, „Sano potrzebuje połączenia, żeby pokazać plan dnia i przepisy.”, „Spróbuj ponownie”).
- Adres inny niż `/`, `/przepisy/<id>`, `/zakupy` (np. `/profil`, `/posilek/2`) albo przepis spoza migawki: „Ten ekran wymaga połączenia.” z linkiem „Plan dnia”.
- Dzień spoza 14 dni migawki: „Tego dnia nie ma w danych offline. Bez połączenia dostępne są dni od … do ….”
- Przyciski „Zmień” / „Wybierz przepis”, porcje i dni listy zakupów są nieaktywne (`aria-disabled`, `aria-describedby` na podpowiedź z paska); brak własnej listy: „Listę zakupów utworzysz po połączeniu.”; narzędzia właściciela: „Zmiana dni, udostępnianie, nowa lista i usunięcie listy są dostępne po połączeniu.”
- Wybrany dzień jest w pamięci strony (online w ciasteczku), więc nie przeżywa przeładowania. Po powrocie do karty następnego dnia „dziś” liczy się od nowa.
- Bez zdjęć potraw: `imageUrl` jest czyszczony w `offlineDay` i `offlineRecipeDetails`, widać grafikę „Brak zdjęcia”.
- Wynik: bez zapisu na serwerze i w IndexedDB.
- Gdzie: `app/offline/page.tsx` → `features/offline/offline-app.tsx` → `offline-day.tsx` / `offline-recipe-screen.tsx` / `offline-shopping.tsx` / `offline-notice.tsx` → wspólne widoki `DayPlanView`, `RecipeView`, `ShoppingListView` → `@sano/core/offline` (`offlineDay`, `offlineWeek`, `offlineRecipeDetails`) → `scaleRecipe` w domenie.

### UC-W23. Zmiana stanu posiłku i odhaczenie produktu bez sieci

- Aktor: domownik w widoku offline. Cel: oznaczyć posiłek (Zjedzony, Pominięty, cofnięcie) albo odhaczyć produkt na liście (własnej lub udostępnionej) mimo braku sieci.
- Warunki wstępne: widok offline z migawką ([UC-W22](#uc-w22-przegląd-planu-przepisu-i-listy-zakupów-bez-sieci)); nie trwa wysyłka kolejki.
- Scenariusz główny:

1.  Użytkownik klika przycisk. Formularz (przyciski `submit` ze stanem docelowym, jak online) woła `onMealState`, a odhaczenie `onClick` → `onChecked`.
2.  `OfflineApp` woła `queueMealState` albo `queueShoppingCheck` (`outbox.ts`). Stan „przed” (`from`) i `profileVersion` są z migawki, czyli z ostatniego stanu serwera.
3.  `replaceChange(profileId, key, wpis)` w jednej transakcji kasuje wcześniejszy wpis o tym samym kluczu (`meal:<data>:<pozycja>` albo `check:<lista>:<produkt>`) i zapisuje nowy. Zmiana z powrotem do stanu z migawki zapisuje `null`, czyli tylko usuwa wpis.
4.  `reloadOutbox` czyta kolejkę, a widok przelicza się z `withOfflineChanges`: stan posiłku, sumy dnia (`totalsByState`, `compareWithKcalGoal`), kcal w pasku tygodnia, odhaczenia. Pasek pokazuje „Do wysłania: N zmian.”.

- Scenariusze alternatywne i błędy:
- „Zjedzony” w przyszłym dniu: przycisk jest `aria-disabled` z podpowiedzią, a `queueMealState` po cichu nic nie robi (`canMarkEatenOn(date, today)` z zegara urządzenia). Serwer sprawdzi to jeszcze raz przy wysyłce.
- Wysyłka w toku (`syncing`): przyciski są wyłączone, a zmiana jest ignorowana.
- Pozycji albo produktu nie ma w migawce: zmiana jest pomijana.
- Błąd IndexedDB: `console.warn`.
- Wynik: wpis w magazynie `outbox` (pola `OfflineChange` plus `profileId`, `key`, `label`, `createdAt`, `schemaVersion`). Migawka się nie zmienia.
- Gdzie: `offline-day.tsx` / `offline-shopping.tsx` → `meal-state-toggles.tsx#MealStateToggles`, `shopping-items.tsx#ItemCheckButton` → `outbox.ts` → `store.ts#replaceChange` → `offline-view.ts#withOfflineChanges` → `day-summary.ts#totalsByState` (domena).

### UC-W24. Wysłanie kolejki zmian po powrocie sieci (synchronizacja)

- Aktor: strona (zwykła albo widok offline), bez udziału użytkownika. Cel: zapisać zmiany z kolejki na serwerze tymi samymi regułami co online i powiedzieć, których nie dało się zapisać.
- Warunki wstępne: w kolejce profilu są wpisy, a profil w ciasteczku to ten sam profil.
- Scenariusz główny:

1.  Wyzwalacze: start strony (zwykła: `SnapshotRefresher`; offline: `OfflineApp`, gdy kolejka niepusta), zdarzenie `online`, powrót do karty (`visibilitychange`), „Spróbuj ponownie” (przeładowanie).
2.  `syncOutbox(profileId)` bierze blokadę Web Locks `sano-offline-sync` (jedna karta naraz; bez Web Locks wysyła bez blokady).
3.  Wpisy w innym `schemaVersion` są usuwane z komunikatem „Nie zapisano: <opis>. Zmiana z poprzedniej wersji aplikacji.”. Reszta idzie partiami po 200 (`OFFLINE_SYNC_MAX_CHANGES`) przez `POST /offline/zmiany` z ciałem `{ profileId, changes }` (tylko pola zmiany).
4.  `changes-response.ts` sprawdza żądanie ([Walidacje](#walidacje)), potwierdza profil z ciasteczka i woła `offline.sync.execute`. `SyncOfflineChanges` waliduje każdy wpis osobno i po kolei woła `day.changeState` albo `shopping.setChecked` (walidacja, reguły domeny, uprawnienia, sygnał SSE po zapisie). Zwraca dla każdego wpisu `applied`, `conflict`, `rejected` albo `retry`.
5.  `settle` → `settleChanges` w jednej transakcji IndexedDB: usuwa rozstrzygnięte wpisy (wszystkie poza `retry`), zapisane przez serwer (`applied`) nanosi na migawkę przez `withOfflineChanges` i oznacza migawkę `staleAt` (dane reszty mogą być starsze, więc zostanie pobrana od razu).
6.  Dla `conflict` i `rejected` `addSyncProblems` dopisuje komunikat do `localStorage` (`sano-offline-problems`). Jeśli poszła choć jedna zmiana: zwykła strona robi `router.refresh()`, widok offline `location.reload()` (SW lub serwer poda zwykłą stronę). `SyncProblems` pokazuje „Zmiany offline” z przyciskiem „Rozumiem”.

- Scenariusze alternatywne i błędy:
- Konflikt stanu posiłku: „Nie zapisano: Obiad pt. 18 gru (zjedzony). W międzyczasie zmieniono to na innym urządzeniu.” (opis z `outbox.ts`, tekst z `sync.ts`; komunikat serwera „Stan posiłku zmienił się w innej karcie. Odśwież stronę.” klient pomija). Taki sam wynik daje dzień zapisany z innego szablonu (`profileVersion`, komunikat serwera „Posiłki w profilu zmieniły się w międzyczasie. Odśwież stronę.”).
- Odrzucenie (`rejected`): „Nie zapisano: <opis>. <powód>”, np. „Posiłek z przyszłego dnia nie może być jeszcze zjedzony”, „Lista zakupów już nie istnieje albo nie jest Ci udostępniona.”, „Tego już nie ma na liście (zmienił się plan). Odśwież stronę.” (odhaczenie produktu, którego plan już nie ma).
- `retry` (kolizja wersji listy po ponowieniu, tylko odhaczenie): wpis zostaje w kolejce.
- Brak sieci, limit 15 s albo 5xx (np. serwer wyłączony za `tailscale serve`): wynik `offline`, kolejka zostaje. 401 albo 409 (brak profilu, inny profil w ciasteczku): `skipped`, kolejka czeka.
- 400, 413, 415: partia jest usuwana z komunikatem „Nie zapisano: <opis>. Serwer odrzucił zmiany (<kod>).”, żeby kolejka nie utknęła.
- Po samym zdarzeniu `online` widok offline wraca na zwykłą stronę dopiero, gdy `/manifest.webmanifest` odpowiada w 5 s (sieć bywa, zanim połączy się VPN).
- Błąd serwera inny niż reguła (np. baza): `sync.execute` rzuca, route zwraca 500, kolejka zostaje.
- Wynik: zmiany zapisane w `DayPlan` i `ShoppingList` (jak online), druga osoba widzi odhaczenia na żywo (SSE), kolejka z rozstrzygniętych wpisów opróżniona, migawka z naniesionymi zmianami.
- Gdzie: `snapshot-refresher.tsx` / `offline-app.tsx` → `sync.ts#syncOutbox` → `app/offline/zmiany/route.ts` → `changes-response.ts` → `getWebCore().offline.sync` → `SyncOfflineChanges` (`offline.ts`) → `ChangeMealState` (`day-plan.ts`) → `DayPlan.changeMealState`, albo `SetShoppingChecked` (`shopping-list.ts`) → `ShoppingList.setChecked`.

### UC-W25. Utrata sieci na otwartej stronie online

- Aktor: domownik na zwykłej stronie. Cel: dowiedzieć się, że zmiana nie zapisze się, i przejść do trybu offline.
- Scenariusz główny: zdarzenie przeglądarki `offline` zmienia `navigator.onLine`; `ConnectionLost` (`offline-status.tsx`) pokazuje u góry pasek „Brak połączenia.” z przyciskiem „Przejdź do trybu offline” (`location.reload()`). Przeładowanie bez sieci daje stronę `/offline` z service workera ([UC-W22](#uc-w22-przegląd-planu-przepisu-i-listy-zakupów-bez-sieci)).
- Scenariusze alternatywne: gdy sieć jest, ale serwer nie odpowiada (wyłączony kontener za `tailscale serve`), akcja kończy się błędem sieci, a `app/(app)/error.tsx` pokazuje „Brak połączenia”, tekst „Nie udało się połączyć z Sano, więc zmiana mogła się nie zapisać…” i przyciski „Przejdź do trybu offline” oraz „Spróbuj ponownie”. Błąd, który nie wygląda na sieciowy (`isConnectionError`: m.in. „Failed to fetch”, „Load failed”), pokazuje „Coś poszło nie tak” i tylko „Spróbuj ponownie” (`retry`). Zwykłe przyciski nie zapisują do kolejki.
- Wynik: bez zmian danych.
- Gdzie: `offline-data-sync.tsx` → `offline-status.tsx#ConnectionLost`; `apps/web/src/app/(app)/error.tsx`.

## Cykl życia

Migawka i wpis kolejki mają własne stany.

```mermaid
stateDiagram-v2
  [*] --> Brak
  Brak --> Aktualna: UC-W21 writeSnapshot
  Aktualna --> Nieaktualna: settleChanges (staleAt)
  Nieaktualna --> Aktualna: pobranie nowszej
  Aktualna --> Brak: Zmień profil (deleteSnapshot)
  Aktualna --> Brak: inny schemaVersion (readSnapshot pomija)
```

```mermaid
stateDiagram-v2
  [*] --> WKolejce: replaceChange
  WKolejce --> WKolejce: kolejna zmiana tego samego klucza zastępuje
  WKolejce --> [*]: powrót do stanu z migawki (usunięcie)
  WKolejce --> Wysyłany: syncOutbox
  Wysyłany --> Zapisany: applied
  Wysyłany --> Odrzucony: conflict / rejected (komunikat)
  Wysyłany --> WKolejce: retry, brak sieci, 5xx, 401, 409
```

| Stan                           | Co wolno                                                                                                  | Kto widzi                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Migawka aktualna / nieaktualna | czytanie w widoku offline; nieaktualna (`staleAt`) jest pobierana od razu przy najbliższej wizycie online | to urządzenie i profil              |
| Wpis w kolejce                 | zastąpienie, usunięcie przez powrót do stanu z migawki; widok nakłada go na migawkę                       | to urządzenie (pasek „Do wysłania”) |
| Wpis wysyłany                  | przyciski zmian w widoku offline czekają (`syncing`)                                                      | to urządzenie                       |
| Zapisany                       | naniesiony na migawkę, znika z kolejki                                                                    | wszyscy (to stan serwera)           |
| Odrzucony                      | tylko komunikat w „Zmiany offline” do kliknięcia „Rozumiem”                                               | to urządzenie, profil z komunikatu  |

## IndexedDB i localStorage na urządzeniu

| Miejsce                                                            | Klucz                          | Zawartość                                                                   | Kod                         |
| ------------------------------------------------------------------ | ------------------------------ | --------------------------------------------------------------------------- | --------------------------- |
| IndexedDB `sano-offline` (wersja struktury 1), magazyn `snapshots` | `profileId`                    | `OfflineSnapshotDto` + opcjonalnie `staleAt`                                | `features/offline/store.ts` |
| IndexedDB, magazyn `outbox`                                        | `id` wpisu, indeks `profileId` | `OfflineChange` + `profileId`, `key`, `label`, `createdAt`, `schemaVersion` | `store.ts`, `outbox.ts`     |
| `localStorage` `sano-offline-profile`                              |                                | id profilu, którego dane pokazuje widok offline                             | `offline-profile.ts`        |
| `localStorage` `sano-offline-problems`                             |                                | lista `{ profileId, message }` niezapisanych zmian                          | `sync-problems.ts`          |

Własny wrapper zamiast biblioteki (ADR 011). `OFFLINE_SCHEMA_VERSION` (1) to wersja formatu danych, `DB_VERSION` to wersja struktury bazy. Migawka w starym formacie jest ignorowana (`readSnapshot` zwraca `undefined`) i pobierana od nowa, wpisy kolejki w starym formacie są usuwane z komunikatem.

## Endpointy

| Endpoint          | Metoda | Wejście                                  | Wyjście                                                         | Kod                                                   |
| ----------------- | ------ | ---------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------- |
| `/offline/dane`   | GET    | ciasteczko profilu                       | `OfflineSnapshotDto` (JSON, `Cache-Control: no-store`) albo 401 | `app/offline/dane/route.ts` → `snapshot-response.ts`  |
| `/offline/zmiany` | POST   | JSON `{ profileId, changes }`, do 256 KB | `{ results: [{ id, status, message? }] }` albo kod błędu        | `app/offline/zmiany/route.ts` → `changes-response.ts` |

To Route Handlery, nie Server Actions: kolejkę wysyła też strona `/offline` podana pod dowolnym adresem. Profil zawsze pochodzi z ciasteczka, a `profileId` z ciała tylko go potwierdza. Tylko `application/json` zmusza przeglądarkę do preflightu CORS z obcego originu, którego endpoint nie obsługuje.

## Czas i współbieżność

- „Dziś” w widoku offline to zegar i strefa urządzenia (`todayOnDevice`), nie `today` z migawki. Przy wysyłce reguły „Zjedzony tylko dziś i wstecz” sprawdza serwer zegarem `zonedClock`.
- Jedna karta wysyła naraz (`navigator.locks`, blokada `sano-offline-sync`), bo dwie karty z tymi samymi wpisami dawałyby fałszywe konflikty (`from` drugiej już by się nie zgadzało).
- Kolejka jest zapisywana bezwzględnie, więc powtórzenie jest bezpieczne: stan docelowy równy obecnemu przechodzi (`ChangeMealState`), a odhaczenie ustawia wartość.
- Dwa pobrania migawki naraz: `inFlight` i `pendingForce` w `SnapshotRefresher`; zapis tylko nowszej (`writeSnapshot`).
- Wpis zastąpiony w trakcie wysyłki zostaje (`settleChanges` usuwa po `id`, nie po kluczu).
- Zmiany serwera idą przez te same use case'y co online: ponowienie konfliktu wersji raz (`changeDay`, `changeList`) i sygnał `publishAfterSave`.

## Walidacje

| Miejsce                | Reguła                                                                                                                | Komunikat                                                                            | Blokada czy ostrzeżenie | Kod                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------- | -------------------------------- |
| `POST /offline/zmiany` | `Content-Type: application/json`                                                                                      | „Oczekiwano JSON” (415)                                                              | blokada                 | `changes-response.ts`            |
|                        | ciasteczko profilu                                                                                                    | „Wybierz profil” (401, też gdy profil nie istnieje)                                  | blokada                 | tamże                            |
|                        | ciało do 256 KB                                                                                                       | „Za duża lista zmian” (413)                                                          | blokada                 | tamże                            |
|                        | poprawny JSON                                                                                                         | „Niepoprawny JSON” (400)                                                             | blokada                 | tamże                            |
|                        | `profileId` z ciała = ciasteczko                                                                                      | „Kolejka innego profilu” (409)                                                       | blokada                 | tamże                            |
|                        | `changes` to tablica do 200 wpisów                                                                                    | „Niepoprawna lista zmian” (400)                                                      | blokada                 | tamże, `syncOfflineChangesInput` |
| Wpis kolejki           | `id` 1–64 znaki, `kind`, data planu, pozycja 1–8, stany, `profileVersion` ISO, `listId` i `productId` UUID, `checked` | „Nieznany format zmiany.” (`rejected`, tylko ten wpis)                               | blokada wpisu           | `offline.ts#offlineChange`       |
| Stan posiłku           | `from` zgodne ze stanem w bazie (albo stan docelowy równy obecnemu)                                                   | konflikt, komunikat u użytkownika „W międzyczasie zmieniono to na innym urządzeniu.” | blokada                 | `ChangeMealState`                |
|                        | niezapisany dzień z tego samego szablonu                                                                              | konflikt jak wyżej                                                                   | blokada                 | `changeDay`                      |
|                        | Zjedzony tylko dziś i wstecz                                                                                          | „Posiłek z przyszłego dnia nie może być jeszcze zjedzony”                            | blokada                 | `DayPlan.changeMealState`        |
|                        | Zjedzony tylko z przepisem                                                                                            | „Najpierw wybierz przepis, potem oznacz „<posiłek>” jako zjedzony”                   | blokada                 | tamże                            |
| Odhaczenie             | lista istnieje i jest dostępna                                                                                        | „Lista zakupów już nie istnieje albo nie jest Ci udostępniona.”                      | blokada                 | `rejectionMessage`               |
|                        | produkt jest jeszcze na liście                                                                                        | „Tego już nie ma na liście (zmienił się plan). Odśwież stronę.”                      | blokada                 | `SetShoppingChecked`             |
| Klient                 | stary `schemaVersion` wpisu                                                                                           | „Zmiana z poprzedniej wersji aplikacji.”                                             | blokada                 | `sync.ts`                        |
|                        | `GET /offline/dane`: brak profilu                                                                                     | „Wybierz profil” (401)                                                               | blokada                 | `snapshot-response.ts`           |

## Gdzie w kodzie

| Warstwa                          | Pliki                                                                                                                                                                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strona i endpointy               | `apps/web/src/app/offline/page.tsx`, `app/offline/dane/route.ts`, `app/offline/zmiany/route.ts`, `apps/web/src/app/(app)/error.tsx`, `apps/web/src/app/(app)/layout.tsx`                                                                                                                                |
| Widok offline                    | `apps/web/src/features/offline/offline-app.tsx`, `offline-day.tsx`, `offline-shopping.tsx`, `offline-recipe-screen.tsx`, `offline-notice.tsx`, `offline-banner.tsx`, `offline-location.ts`                                                                                                              |
| Magazyn, kolejka, synchronizacja | `features/offline/store.ts`, `outbox.ts`, `sync.ts`, `sync-problems.ts`, `offline-profile.ts`, `changes-response.ts`, `snapshot-response.ts`                                                                                                                                                            |
| Część na zwykłej stronie         | `features/offline/offline-data-sync.tsx`, `snapshot-refresher.tsx`, `offline-status.tsx` (`SyncProblems`, `ConnectionLost`), `forget-offline-profile.tsx`                                                                                                                                               |
| Wspólne widoki                   | `features/day-plan/day-plan-view.tsx`, `meal-card.tsx`, `meal-state-toggles.tsx`, `online-day-plan.tsx`, `features/recipes/recipe-view.tsx`, `features/shopping-list/shopping-list-view.tsx`, `shopping-items.tsx`, `online-shopping-list.tsx`, `features/navigation/app-link.tsx`, `tab-bar.tsx`       |
| Use case'y                       | `packages/core/src/application/meal-planning/offline.ts` (`GetOfflineSnapshot`, `SyncOfflineChanges`), `meal-planning-module.ts#createOffline`, `packages/core/src/composition/web.ts` (`offline.snapshot`, `offline.sync`)                                                                             |
| Format i widok z migawki         | `packages/core/src/application/meal-planning/offline-dto.ts`, `offline-view.ts` (`offlineDay`, `offlineWeek`, `todayOnDevice`, `withOfflineChanges`), `packages/core/src/application/recipes/offline-recipe.ts` (`offlineRecipeDetails`), wejście `packages/core/src/offline.ts` (`@sano/core/offline`) |
| Domena                           | `packages/domain/src/meal-planning/day-summary.ts#totalsByState`, `day-plan.ts#canMarkEatenOn`, `DayPlan.changeMealState`                                                                                                                                                                               |
| Service worker                   | `apps/web/public/sw.js` (podaje `/offline`, nie trzyma danych)                                                                                                                                                                                                                                          |
| Decyzje                          | `docs/decisions/011-offline-week.md`                                                                                                                                                                                                                                                                    |

## Na rozmowie

- Problem: plan i zakupy są potrzebne tam, gdzie zasięgu nie ma. Zamiast zapisywać strony, zapisuję w telefonie dane (migawkę) z datą i kolejkę zmian. Dzięki temu widać, z kiedy jest plan, i da się go zmieniać.
- Zakres to świadome ograniczenie: offline tylko „zjedzony / pominięty” i odhaczanie zakupów, bo to jedyne rzeczy, które robi się w kuchni i w sklepie. Wybór przepisu zostawiłem online, bo wymagałby zapisania w telefonie całej puli przepisów, a lista zakupów i tak się przelicza z planu.
- Konflikt: gdy ktoś zmienił posiłek w międzyczasie, moja zmiana offline nie nadpisuje po cichu, tylko pojawia się komunikat. Przy odhaczaniu zakupów ostatnia zmiana wygrywa, bo to prosta decyzja „kupione albo nie”.
- Koszt i ryzyko: dane leżą na telefonie, a Safari może je usunąć po tygodniu bez otwierania. Synchronizacja idzie ze strony, a nie z systemu, bo systemowa nie działa na iPhonie. Historia STAR 10 w [rozmowie](../rozmowa.md), [decyzja 22](../decyzje.md).
