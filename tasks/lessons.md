# Lessons learned

Zasady wpisu: jedna reguła = 1–2 zdania, forma "rób / nie rób X, bo Y", data na końcu.
Co jakiś czas przeglądaj: stałe reguły przenoś do docs/conventions.md lub CLAUDE.md;
krytyczne zamieniaj w hook/test/regułę lintera; nieaktualne usuwaj.

## Testy

## Architektura / API

- **Composition root dziel na konteksty domeny i fasady aplikacji, nie jeden płaski obiekt z wszystkimi use case'ami.** Dlaczego: płaski `getCore()` z 26 use case'ami ukrywał konteksty i dawał web dostęp do zapisu; użytkownik uznał go za „zbyt ogólny, bez DDD i Clean Code” (2026-11-30). Nowy use case rejestruj w module swojego kontekstu i wystawiaj tylko tej aplikacji, która go potrzebuje.

- Zamienniki składników są tylko do podglądu: nie dodawaj ich wyboru ani zapisu w planie dnia. Przeliczaj je na porcje tak samo jak składniki, bo tak zdecydował właściciel produktu (2026-11-26).

- **Funkcje „dla kogo” (udostępnianie, uprawnienia) projektuj pod przyszłe logowanie: wskazuj osobę (profil), nie link z tokenem, a „kto działa” przekazuj do use case'u z warstwy aplikacji (dziś ciasteczko profilu, potem sesja), nigdy z pól formularza; uprawnienia sprawdza domena.** Dlaczego: logowanie kiedyś dojdzie i ma zmienić tylko źródło tożsamości, a nie model i use case'y (uwaga użytkownika przy liście zakupów, 2026-12-14).

## Narzędzia i środowisko

- Tailwind 4: nie nazywaj własnych `@utility` tak samo jak klasy generowane z tokenów (np. `bg-grid` przy tokenie `--color-grid`), bo token wygrywa po cichu. Używaj prefiksu, np. `notebook-grid` (2026-11-26).
- Next 16 dev (Turbopack): jeśli zmiany w `globals.css` nie są widoczne, usuń `apps/<app>/.next/dev` i zrestartuj dev. Cache potrafi podawać stary CSS (2026-11-26).
- Prisma 7: `migrate dev` nie generuje klienta ani nie uruchamia seeda. Po zmianie schematu odpal `pnpm db:generate` i `pnpm db:seed` z roota repo (2026-11-26).
- Prisma 7 `migrate dev` (także `--create-only`) w trybie nieinteraktywnym odmawia, gdy migracja ma ostrzeżenie (np. nowa unikalność). Wtedy: `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` do nowego katalogu migracji, przejrzyj SQL i zastosuj `prisma migrate deploy`. Nie zabijaj `pnpm dev` przez `pkill -f "pnpm dev"` ani `kill $(pgrep -f …)`: wzorzec trafia też we własną powłokę polecenia (2026-12-01, powtórzone 2026-12-09 z `next start` i `pgrep -f`). Serwer zatrzymuj po PID-zie z `ss -ltnp | grep :<port>` (i PID-ach `pnpm` z `pgrep -a`, wybranych ręcznie).
- Prisma 7: unikalność z kolumną `NULL` (np. `@@unique([recipeId, sectionId, productId])`) nie łapie powtórzeń przy `NULL`, bo w Postgresie NULL ≠ NULL. Dodaj indeks częściowy `@@unique([…], where: { kolumna: null })` (preview `partialIndexes` w `generator`), a po migracji sprawdź `prisma migrate diff --from-config-datasource --to-schema …` (pusty = bez dryfu). Dlaczego: review sekcji przepisu, R2 (2026-12-10).
- Po `pnpm db:generate` zrestartuj `pnpm dev`. Działający dev trzyma stary klient Prisma (singleton), który nie zna nowych pól: np. `status` przychodzi jako `undefined` i domena rzuca „Nieznany status”. Weryfikacja curlem tuż po migracji tego nie wyłapie, jeśli kod jeszcze nowego pola nie czyta (2026-11-27).
- Next 16 dev blokuje obce originy (`allowedDevOrigins`): strona z innego hosta niż `localhost` renderuje się, ale bez JS (komponenty klienckie nie reagują na klik, router robi pełne przeładowania). Lista jest w `scripts/dev-origins.ts` (`127.0.0.1`, IPv4 maszyny, nazwa hosta, Tailscale), wspólna dla `next.config.ts` obu aplikacji. Nowa aplikacja w monorepo (np. Storybook) potrzebuje tego samego; admin go nie miał i `/komponenty` „nie działało” (2026-11-27, admin 2026-12-03).
- Next 16 (Cache Components) po nawigacji klienckiej trzyma poprzednią stronę w DOM jako ukrytą (`<Activity>`): dwa `h1`, dwa formularze z tymi samymi polami. W Playwright zawężaj zapytania do `main:visible` i nie czekaj na `getByRole("alert")`, bo ma go też ogłaszacz trasy Next. To nie błąd aplikacji (2026-11-30). Zrzut ekranu z domyślnym `caret: "hide"` w trakcie hydracji daje fałszywy błąd hydracji (`caret-color` na `<input>`): w testach z kontrolą konsoli używaj `caret: "initial"` (2026-12-03).
- React 19 resetuje formularz po akcji z `<form action>`, a kontrolowany `<select>` wraca wtedy wizualnie do wartości z pierwszego renderu (stan zostaje nowy). Formularze z `useActionState` wysyłaj przez `onSubmit={submitWithoutReset(formAction)}` (`@sano/ui/form-hooks`), a w testach sprawdzaj wartość listy po błędzie walidacji (2026-11-30).
- **Obrazek do pokazania użytkownikowi (podgląd ikon, zrzut) otwieraj w VS Code poleceniem `code <ścieżka>`, nie linkiem Markdown `![](…)` do pliku w `/tmp`.** Panel rozmowy nie wyświetla lokalnych plików spoza workspace, a użytkownik „nie widział podglądu” wariantów ikony (2026-12-09).

## Model danych

- **Posiłek w planie dnia to zawsze 1 porcja; liczba porcji istnieje tylko na ekranie przepisu** (do policzenia, ile składników przygotować). Nie dodawaj porcji do planu ani do makro dnia. Dlaczego: plan liczył makro na N porcji z przycisków − N +, a użytkownik planuje to, co sam zje, a gotuje na więcej osób osobno (uwaga użytkownika, 2026-12-02).

- **Planowanie posiłków to planowanie tygodnia, nie tylko dnia dzisiejszego: dzień wybiera użytkownik (tydzień pon–nd na stronie głównej + kalendarz z dowolną datą).** Nie upraszczaj „najpierw tylko dziś, wybór dnia później”, kiedy referencja pokazuje pasek tygodnia na ekranie głównym. Dlaczego: część A zbudowana na „zawsze dziś” musiała zmienić use case'y i poprawki z review w trakcie domknięcia (uwaga użytkownika, 2026-12-02).

- **Wartości, które admin wybiera wielokrotnie (np. nazwy miar: sztuka, łyżka, szklanka), trzymaj w słowniku w bazie, nie jako wolny tekst w formularzu.** Dlaczego: wolny tekst daje „łyżka” / „Łyżka” / „lyzka” jako trzy różne miary (uwaga użytkownika do formularza produktu, 2026-11-30). Wagę miary trzymamy przy produkcie, bo zależy od produktu (łyżka mąki ≠ łyżka oleju).
- **Grupy przepisów to etykiety: przepis może mieć kilka grup (np. ten sam przedział kalorii), a grupy nie mają ustawianej kolejności.** Nie zakładaj „jednej kategorii jak w menu”, kiedy model jest niejasny: zapytaj o przykład grupy, zanim zaprojektujesz schemat. Dlaczego: zrobiłem kolejność ↑/↓ i jedną grupę na przepis, a użytkownik po zobaczeniu `/grupy` cofnął obie decyzje (2026-11-30).

- **Nie czytaj `.env.example` (`cat`, `sed`): zakaz „nie czytaj `.env*`” obejmuje też wzór, a klasyfikator odrzuca całe polecenie.** Nowe zmienne dopisuj (`cat >>`), istnienie sprawdzaj `grep -q` bez wypisywania. Dlaczego: polecenie z `cat .env.example` zostało odrzucone w trakcie pracy nad zdjęciami (2026-12-04).

## UI

- **Kolejność w obsłudze zdarzeń DOM rozwiązuj fazami zdarzenia (`capture` przed zwykłym nasłuchem na celu), nie timerem (`setTimeout`, `queueMicrotask`).** Przy zdarzeniu z przeglądarki mikrozadania biegną po każdym nasłuchu, więc `queueMicrotask` nie czeka na pozostałe pola, a `setTimeout` to zgadywanie kolejności (uwaga użytkownika, 2026-12-03). Uwaga: `stopPropagation()` w nasłuchu `capture` na celu pomija też zwykłe nasłuchy na tym samym elemencie.

- **Wybór przepisu dla posiłku: tylko przepisy z grupy posiłku, bez przełączania grup.** Grupa w szablonie to decyzja użytkownika o tym, co je w danym posiłku, a przełącznik grup ją obchodził. Regułę trzymaj w domenie, nie tylko w UI, bo Server Action to publiczny endpoint (uwaga użytkownika, 2026-12-02).

- **Numery na marginesie (`MarginList`) tylko tam, gdzie kolejność jest treścią (kroki przepisu), nie w planie dnia.** Posiłek rozpoznaje się po nazwie i porze, a numer z czerwoną linią tylko zagracał ekran (uwaga użytkownika, 2026-12-02).

- **Wartości liczone z pól formularza (makro na porcję, ostrzeżenia kcal) pokazuj na żywo, nie „po zapisie”.** Liczy domena przez klienckie wejście `@sano/core/preview`, nie kod w aplikacji. Dlaczego: przy „po zapisie” po dodaniu składnika kalorie stały w miejscu i wyglądało to na błąd (uwaga użytkownika, 2026-11-30). Propozycja „po zapisie” z pytania 3 była zgodą na skrót, którego użytkownik nie przetestował: przy wyborze między „po zapisie” a „na żywo” w formularzu domyślnie zakładaj „na żywo”.

- **Makro w listach pokazuj w stałych kolumnach z etykietami (Kalorie, Białko, Tłuszcze, Węgle), nie w jednej linii ze skrótami B/T/W.** Makro składnika zawsze na 100 g. Dlaczego: linia „19 kcal, B: 1 g, T: 0 g…” małym szarym tekstem była nieczytelna (2026-11-27). Etykiety jak w makro na porcję, żeby oba miejsca czytało się tak samo. Zamienniki też tylko na 100 g, bez kcal dla danej ilości (decyzja z 2026-11-27).

## Workflow

- **Kolejność po każdej funkcjonalności: zmiany w kodzie → `/review` → `/opisy`.** Opisów w `docs/learning/` nie aktualizuj przed review, bo poprawki z review zmieniają kod i opis byłby nieaktualny (uwaga użytkownika, 2026-12-02).
