# 010. Lista zakupów: pozycje liczone z planu, udostępnianie profilom, odświeżanie przez SSE

- Status: przyjęta
- Data: 2026-12-14

## Kontekst

Użytkownik planuje posiłki na tydzień i chce z planu zrobić zakupy: jedną listę produktów z sumą ilości z wybranych dni. Posiłek w planie to zawsze 1 porcja (decyzja 2026-12-02), ale gotuje się często na więcej osób, więc porcje do kupienia trzeba móc zmienić osobno dla każdego przepisu. Na zakupy idzie czasem druga osoba, więc lista ma być zapisana na serwerze, widoczna na innym urządzeniu i u innego domownika, a odhaczenia mają pojawiać się u obu na bieżąco. Logowania dziś nie ma (profil to domownik wybrany ciasteczkiem, ADR 005), ale kiedyś dojdzie. Decyzje użytkownika z 2026-12-14 są w `tasks/todo.md` (lista zakupów).

## Decyzja

1. **Lista jako agregat `ShoppingList` w kontekście meal-planning** (`packages/domain/src/meal-planning/shopping-list.ts`). Zapisuje tylko decyzje użytkownika: właściciel (profil), dni (1–14), porcje przepisów zmienione ręcznie (0–112, 0 = nie kupuję), odhaczone produkty, profile, którym listę udostępniono, i wersję. Jedna bieżąca lista na profil; „Nowa lista” zastępuje poprzednią w tej samej transakcji.
2. **Pozycje są liczone, nie zapisywane.** `buildShoppingList` (domena) liczy je przy każdym odczycie z planu właściciela: tylko zaplanowane posiłki z przepisem, 1 porcja na posiłek albo porcje ręczne, przepis przeliczony przez `scaleRecipe` na 1 porcję i pomnożony, suma po produkcie z części głównej i sekcji, bez zamienników. Miara domowa tylko wtedy, gdy wszystkie wystąpienia produktu mają tę samą. Dni bez zapisanego planu to podgląd z szablonu: nic nie dodają, a ich posiłki liczą się jako „bez przepisu” (lista jest niepełna). Zmiana planu od razu zmienia listę. Zmiana dni listy zachowuje ręczne porcje i odhaczenia tylko dla przepisów i produktów, które zostają na liście.
3. **Dni:** trzy opcje od dnia wybranego w planie (zwykle dziś): „Ten tydzień” (pon–nd), „14 dni” i „Wybrane dni” (z tego i następnego tygodnia). Opcja to tylko sposób wyboru: lista zapisuje zbiór dat (`DATE[]`).
4. **Udostępnianie wskazuje profil, nie link.** Właściciel wybiera profile (`ShoppingListShare`). Osoba z udostępnieniem widzi listę w swojej zakładce „Zakupy”, odhacza i zmienia porcje, ale nie zmienia dni ani udostępnienia i nie usuwa listy. Każdy use case dostaje profil, który działa (`profileId`), z warstwy aplikacji: dziś z ciasteczka `sano-profile`, nigdy z pól formularza. Uprawnienia sprawdza agregat (`accessFor`, `require`). Lista niedostępna wygląda jak nieistniejąca (`NotFoundError`).
5. **Równoległe zmiany:** wersja listy to `updatedAt` (jak w `DayPlan`). Zmiany są bezwzględne (zaznacz produkt, ustaw 3 porcje), więc konflikt wersji, np. dwie osoby odhaczające w tej samej chwili, ponawiamy raz na świeżym stanie.
6. **Odświeżanie na żywo przez SSE, powiadomienia przez Postgres `LISTEN/NOTIFY`.** Route Handler `GET /zakupy/zdarzenia` trzyma strumień `text/event-stream` i wysyła `change`, a strona robi `router.refresh()` (z opóźnieniem 300 ms, żeby seria odhaczeń dała jedno odświeżenie). Powiadomienie nie niesie danych: strona czyta listę od nowa przez use case, z kontrolą dostępu. Port `ShoppingListEvents` w core (`publish(profileId, origin?)`, `subscribe(profileIds)`), a wysyłka po udanym zapisie przez `publishAfterSave`, które tylko loguje błąd powiadomienia (zapis już się udał). Kluczem jest profil: właściciel listy, bo lista liczy się z jego planu (zapis listy i zapis planu dnia właściciela wysyłają ten sam sygnał), oraz odbiorca, który listę dostał albo stracił (udostępnienie, „Nowa lista”, usunięcie). Strona słucha swojego profilu i właścicieli list jej udostępnionych; sygnał na własnym kanale przelicza, których właścicieli słuchać, więc także pierwsze udostępnienie dociera na żywo. `origin` to identyfikator karty, z której przyszła zmiana: strumień tej karty pomija sygnał, bo akcja i tak odświeża stronę (bez tego każda zmiana dawałaby dwa pełne odświeżenia). Implementacja w infrastrukturze: `pg_notify` przez Prisma i jedno leniwe połączenie `pg` z `LISTEN` na proces. Po zerwaniu połączenia (błąd albo zamknięcie, np. restart bazy) słuchacz łączy się ponownie co 2, 4, 8, 15, potem 30 s, dopóki ktoś słucha, i po udanym połączeniu wysyła sygnał wszystkim; strony po ponownym połączeniu `EventSource` też odświeżają się same, bo zdarzenia z przerwy mogły przepaść. Subskrybent, dla którego nie udało się połączyć z bazą, nie zostaje w pamięci.

## Konsekwencje

- Cztery nowe tabele (migracja `shopping_lists`) z kaskadami: usunięcie profilu, przepisu albo produktu sprząta porcje, odhaczenia i udostępnienia.
- Odhaczony produkt zostaje odhaczony, gdy zmieni się jego ilość w planie (decyzja 2026-12-14, bez oznaczenia „zmieniło się”).
- Odczyt listy liczy przepisy na nowo z planu: najwyżej 14 dni × 8 posiłków, jeden odczyt planów, przepisów i produktów.
- Bez logowania udostępnienie to wygoda, nie zabezpieczenie: każdy w VPN może wybrać dowolny profil. Po dodaniu logowania zmieni się tylko źródło profilu w web (sesja zamiast ciasteczka), bez zmian w domenie, core i schemacie.
- Każda otwarta strona listy trzyma jedno połączenie HTTP. Na proces web jest jedno dodatkowe połączenie z bazą do `LISTEN`, otwierane dopiero przy pierwszym subskrybencie. Komentarz co 25 s podtrzymuje strumień przez `tailscale serve`. `next build` + `next start` (Docker) trzyma strumień tak samo jak dev, bo to długo działający proces Node.
- Porcje i odhaczenie przyjmują tylko przepis i produkt, które są na liście (Server Action to publiczny endpoint); odznaczyć można zawsze. Zmiana dni przycina odhaczenia według produktów przepisów z nowych dni bez ręcznych porcji, więc przepis z 0 porcji nie traci odhaczeń.
- Core zależy od `pg` (ta sama wersja co w adapterze Prisma). ESLint blokuje jej import poza infrastrukturą i fasadami.
- Service worker nie przechwytuje `/zakupy/zdarzenia` (przechwytuje tylko nawigacje i pliki statyczne, ADR 009).
- Testy w Playwright nie mogą czekać na `networkidle`, bo strona listy ma stale otwarte połączenie.

- Tryb offline (ADR 011): bez sieci lista jest widoczna z migawki na urządzeniu i można ją odhaczać (kolejka, potem `shopping.setChecked`). Porcje, dni, udostępnianie i usuwanie listy tylko online, bo pozycje liczy serwer z planu.

## Rozważane alternatywy

- **Lista jako zapisana kopia pozycji (snapshot przy tworzeniu):** odrzucona. Rozjeżdżałaby się z planem, a każdą zmianę planu trzeba by przenosić ręcznie.
- **Odhaczenia w `localStorage`:** pierwsza propozycja, odrzucona przez użytkownika. Nie działa na drugim urządzeniu ani u drugiej osoby.
- **Udostępnianie linkiem z tokenem:** odrzucone. Link działa dla każdego, kto go ma, a po dodaniu logowania trzeba by go zastąpić; udostępnienie profilowi przechodzi na konta bez zmian.
- **WebSocket:** Route Handlery Next go nie obsługują. Trzeba by własnego serwera Node zamiast `server.js` z trybu standalone albo osobnej usługi w Compose. Kanał jest potrzebny tylko w jedną stronę (zmiany idą Server Actions), więc SSE wystarcza.
- **Odpytywanie co kilka sekund (`router.refresh()` w interwale):** prostsze, ale obciąża serwer także wtedy, gdy nic się nie zmienia, i daje opóźnienie.
- **Zdarzenia w pamięci procesu zamiast `LISTEN/NOTIFY`:** nie działają między procesami (np. Docker i `pnpm dev` na tej samej bazie albo kilka instancji web).
