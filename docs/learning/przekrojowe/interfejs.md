# Interfejs: wygląd, listy wyboru i dostępność

Wspólny pakiet `packages/ui` (`@sano/ui`), używany przez web i admina. Nie ma w nim logiki biznesowej ani dostępu do danych.

## Po co

Web (telefon, kuchnia) i admin (biurko) mają jeden wygląd, zdefiniowany w jednym miejscu. Własny motyw, bo nie kopiujemy wyglądu Respo i chcieliśmy uniknąć typowego wyglądu „generowanego UI”. Wspólny jest też sposób pokazywania zdjęć potraw i grafika zastępcza. Własne listy wyboru, bo natywny `<select>` wygląda inaczej w każdej przeglądarce i nie da się go ostylować pod motyw.

## Motyw „Zeszyt w kratkę” (ADR 003)

- Kierunek: kuchenny zeszyt z przepisami. Tylko jasny motyw (`color-scheme: light`).
- Kolory: tylko tokeny z `packages/ui/src/theme.css` (`paper`, `sheet`, `graphite`, `muted`, `ink`, `ink-strong`, `ink-soft`, `margin`, `grid`, `line`). Domyślna paleta Tailwinda jest wyłączona, więc kolor spoza palety po cichu nie zadziała. Kontrast tekstu na papierze policzony skryptem (WCAG AA, ≥ 4,5:1); czerwień marginesu zmieniona z `#D64545` na `#C23A3A`, bo miała 4,26:1.
- Fonty: Bricolage Grotesque (nagłówki) i Atkinson Hyperlegible Next (treść i liczby, projektowany pod czytelność), z `latin-ext`, hostowane lokalnie przez `next/font`.
- Jeden mocny element: czerwona linia marginesu (`MarginList`), tylko tam, gdzie kolejność jest treścią, czyli w krokach przepisu. W planie dnia jej nie ma, bo posiłek rozpoznaje się po nazwie i porze (lessons 2026-12-02). Kratka (`notebook-grid`) tylko w nagłówkach. Bez cieni i gradientów, wiersze oddzielone liniami zamiast kart.
- Admin: ten sam motyw, gęstszy (szersza strona, mniejsze odstępy, tabele).
- `globals.css` w aplikacjach ma 3 linie (Tailwind, theme, `@source` na `packages/ui/src`).

## Mobile-first i komponenty

- Web: kolumna `max-w-md`, dolny pasek zakładek (tylko przy wybranym profilu) z marginesem `safe-area-inset-bottom` (`apps/web/src/features/navigation/main-navigation.tsx`, wstawiany przez `apps/web/src/app/(app)/layout.tsx`), cele dotyku ≥ 44 px (`Button` `md` / `icon` / `fill`; `fill` dzieli wiersz po równo, żeby „Zmień / Pomiń / Zjedzony” z ikonami zmieściły się w 390 px), pasek tygodnia z komórkami ≥ 44 px przy 360 px.
- Wejścia pakietu: `@sano/ui/theme.css`, `@sano/ui/fonts`, `@sano/ui` (komponenty bez stanu, działają w Server Components: `NotebookHeader`, `MarginList`, `Button`, `SkipLink`, `TextField`, ikony), `@sano/ui/form-hooks` i `@sano/ui/select` (oba `"use client"`, bo mają stan).
- `normalize.ts` (`@sano/ui/select`) to zwykły moduł bez `"use client"`, więc da się go wołać z serwera; główne `@sano/ui` zostaje bez stanu.
- `pnpm lint` obejmuje `packages/ui` (`packages/ui/eslint.config.mjs`). Refy tworzy komponent i podaje do `useListbox`, który ich nie zwraca (reguła `react-hooks/refs`).
- Formularze z `useActionState` wysyłają się przez `onSubmit={submitWithoutReset(formAction)}`, bo React 19 resetuje formularz po akcji z `<form action>`, a kontrolowana lista wracałaby wizualnie do wartości z pierwszego renderu (lessons 2026-11-30).

## Listy wyboru: `Select`, `MultiSelect`, `Combobox`

Własne listy z `packages/ui/src/select/` (ok. 1700 linii). Natywnego `<select>` ani checkboxów w formularzach już nie ma.

| Komponent     | Do czego                                       | Gdzie używany                                                                                                              |
| ------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Select`      | Jedna pozycja z krótkiej listy                 | Web: pora i grupa posiłku w profilu (`size="lg"`). Admin: miara w produkcie i składniku, filtry list przepisów i produktów |
| `MultiSelect` | Wiele pozycji                                  | Admin: grupy przepisu                                                                                                      |
| `Combobox`    | Jedna pozycja z długiej listy, z wyszukiwaniem | Admin: produkt w składniku i zamienniku przepisu                                                                           |

### UC-A12. Podgląd list wyboru i zdjęcia potrawy (strona robocza `/komponenty`)

- Aktor: deweloper lub admin. Cel: obejrzeć i sprawdzić ręcznie komponenty list i `RecipePhoto` w różnych przypadkach, bez danych z bazy.
- Warunek wstępny: znajomość adresu `/komponenty`. Link w `admin-nav.tsx` nie istnieje. Strona zostaje w adminie do czasu przejścia na Storybook jako osobną aplikację (planowane).
- Scenariusz:
  1. Wejście na `/komponenty` (Server Component, bez bazy i bez `connection()`).
  2. Strona renderuje najpierw `PhotoShowcase` (`RecipePhoto` w rozmiarach `full` i `thumb`, ze zdjęciem z obrazka SVG w adresie `data:` i bez zdjęcia, czyli z grafiką talerza), potem `SelectShowcase` (`"use client"`) z sekcjami „Kontrolowane”, „W formularzu (FormData)”, „Błąd i blokada”, „Przypadki brzegowe”, „Pole wymagane”, „W kontenerze z overflow”, „Na dole strony”, „Lista z wyszukiwaniem (Combobox)”.
  3. Użytkownik otwiera listę myszą lub klawiaturą i wybiera pozycję.
  4. W sekcji „W formularzu (FormData)” wysyła formularz i widzi, jakie pary nazwa–wartość trafiły do `FormData`. W sekcji „Lista z wyszukiwaniem (Combobox)” wpisuje fragment nazwy produktu, wysyła formularz (akcja pokazuje `getAll("product")`) i przyciskiem „Ustaw z zewnątrz: Banan” zmienia wartość pola kontrolowanego z kodu.
- Wynik: brak zmiany stanu, brak zapisu do bazy.
- Gdzie: `apps/admin/src/app/komponenty/page.tsx` → `apps/admin/src/features/ui-showcase/photo-showcase.tsx`, `select-showcase.tsx` → `packages/ui/src/select.ts` (wejście `@sano/ui/select`) → `select/select.tsx`, `select/multi-select.tsx`, `select/combobox.tsx`, `select/normalize.ts`, `select/parts.tsx`, `select/use-listbox.ts`, `select/use-required.ts`. Domena i core nie biorą udziału.

### Zachowanie `Select` i `MultiSelect`

- Wzorzec WAI-ARIA „select-only combobox”: fokus zostaje na polu (`role="combobox"`), aktywną pozycję wskazuje `aria-activedescendant` (`use-listbox.ts#useListbox`).
- Klawiatura: strzałki, Home/End, PageUp/PageDown, Enter/Spacja, Escape, Tab, wpisywanie pierwszych liter. Pozycje `disabled` są pomijane. Lista otwiera się w górę, gdy brakuje miejsca poniżej.
- Lista w top layer: `<ul popover="manual">` pokazywany przez `showPopover()` w `useLayoutEffect`, `position: fixed` liczone z prostokąta pola (`popupStyle`), więc kontener z `overflow` ani `z-index` jej nie przycina. `maxHeight` to najwyżej 288 px, ale nie więcej niż wolne miejsce po wybranej stronie (nie mniej niż 120 px); wysokość okna to `document.documentElement.clientHeight`, a nie `innerHeight` (przybliżenie i klawiatura ekranowa zmieniają tylko visual viewport).
- Lista podąża za polem przy przewijaniu strony i kontenerów, `resize` i zdarzeniach `visualViewport` (najwyżej raz na klatkę) i zamyka się, gdy pole znika z widoku (`isHidden`: poza oknem albo poza przewijanym przodkiem), jak natywny `<select>` w Chrome. Sprzątanie efektu robi `hidePopover()` i zamyka listę także wtedy, gdy Next ukrywa stronę przez `<Activity>` (nawigacja wstecz). Bez Popover API zostaje `fixed` z `z-index`.
- Formularze: wartość idzie przez ukryty `<input name>`. W `Select` trafia tylko wartość obecna w `options` (wartość spoza opcji nie jest wysyłana, jak w natywnym `<select>`). `MultiSelect` wysyła jeden input na wartość (odczyt przez `formData.getAll`), tylko z opcji, w kolejności `options`, bez powtórzeń. Pułapka przy polach powtarzanych w wierszach: parowanie `getAll` po indeksie się rozjeżdża, gdy któryś wiersz nic nie wyśle. Rozwiązanie w formularzu produktu: własny ukryty input w każdym wierszu ([katalog, UC-A2](../konteksty/katalog.md#uc-a2-utworzenie-produktu)).
- Tryb kontrolowany (`value` + `onValueChange`) albo niekontrolowany (`defaultValue`), wybierany przy pierwszym renderze (`use-controllable.ts#useControllable`). `form.reset()` przywraca wartość domyślną (`useFormReset`). Ukryty input nie emituje `change`, więc kod reagujący na zmianę ma brać wartość z `onValueChange`, a nie z `form.requestSubmit()`.
- `MultiSelect` ogłasza przełączenia czytnikowi ekranu przez region `aria-live="polite"`. Pusta lista pokazuje „Brak pozycji”.
- `size="lg"` (44 px) używa profil w `apps/web`.

### Pole wymagane (`required`)

Formularze mają `noValidate`, a ukryty `<input>` nie podlega walidacji przeglądarki, więc pole samo pilnuje wysyłki (`use-required.ts#useRequired`):

- Nasłuch `submit` w fazie capture na formularzu: puste pole robi `preventDefault` i renderuje komunikat przez `flushSync` (pole dostaje `aria-invalid`, `aria-describedby` i `data-required-missing`).
- Zwykły nasłuch robi `stopPropagation` (zatrzymuje `onSubmit` i `<form action>` Reacta, które działają na korzeniu) i daje fokus pierwszemu polu z `data-required-missing`, czyli pierwszemu pustemu w kolejności dokumentu. Kolejność ustalają fazy zdarzenia, nie timer (lessons, sekcja UI).
- Komunikat ma `role="alert"`. Działa jak CSS `:user-invalid`: po pierwszej próbie wraca od razu, gdy pole znów opróżnić; znika po wyborze i `form.reset()`. Zablokowane pole nie jest sprawdzane.
- Wysyłka przed hydratacją idzie bez tej kontroli, a walidacja w Server Action zostaje źródłem prawdy.

| Obiekt / pole                                               | Reguła                        | Komunikat (przykład)                                                                                          | Typ                                                                | Miejsce w kodzie                         |
| ----------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------- |
| Pole listy `required` (`Select`, `MultiSelect`, `Combobox`) | wartość wybrana przed wysyłką | domyślnie „Wybierz pozycję” (bez kropki); własne: „Wybierz co najmniej jedną grupę”, „Wybierz produkt” (demo) | blokada w przeglądarce (z JS po hydratacji); serwer i tak waliduje | `packages/ui/src/select/use-required.ts` |

### Zachowanie `Combobox`

`Combobox` (`select/combobox.tsx`, WAI-ARIA „combobox with list autocomplete”): fokus jest w polu tekstowym (`<input role="combobox" aria-autocomplete="list">`), `useListbox` pracuje w trybie `editable`.

- **Filtrowanie:** wpisany tekst zawęża listę po fragmencie `searchText ?? label`, bez wielkości liter i polskich znaków (`normalize.ts#normalizeForSearch`: „lo” znajdzie „Łosoś”; `ł` osobno, bo NFD go nie rozkłada). Znormalizowane teksty opcji liczą się raz na listę opcji (`useMemo`). `searchText` (`types.ts`) pozwala szukać po samej nazwie, gdy etykieta ma dopiski.
- **Brak wyników:** lista pokazuje `<li role="presentation">` z tekstem „Brak pasujących pozycji” (`noResultsText`), a nie pozycję do wyboru. Region `aria-live="polite"` ogłasza „1 wynik”, „3 wyniki”, „5 wyników” (`normalize.ts#resultsLabel`, polska odmiana) albo brak wyników, tylko gdy lista jest otwarta i użytkownik pisał.
- **Id pozycji:** z wartości, a nie z indeksu (`optionKey`, znaki spoza `A-Za-z0-9_-` zamieniane na `_`), żeby po zawężeniu listy ten sam id nie wskazywał innej pozycji i czytnik ogłosił zmianę `aria-activedescendant`.
- **Klawiatura:** strzałki wybierają pozycję (przy zamkniętej liście otwierają ją), Enter zatwierdza podświetloną pozycję. Znaki, Spacja, Home i End należą do pola. Tab zatwierdza podświetloną pozycję i przechodzi dalej (jak w `Select`). Escape zamyka listę i przywraca nazwę wybranej pozycji (`stopPropagation`, żeby nie zamknął okna dialogowego wokół pola). Podczas kompozycji IME (`isComposing`) klawisze są ignorowane, bo Enter zatwierdza wtedy tekst, a nie wybór.
- **Pusty tekst:** nic nie jest podświetlone. Enter przy otwartej liście bez podświetlenia nie wysyła formularza, tylko kończy edycję (`commitQuery`). Jeśli tekst jest pusty, a wybór niepusty, wybór jest czyszczony (`onValueChange("")`), także przy wyjściu z pola; każdy inny wpisany tekst bez wyboru wraca do nazwy wybranej pozycji.
- **Mysz:** klik w pole zaznacza tekst (wpisywanie zastępuje nazwę, nie dopisuje do niej) i otwiera listę na wybranej pozycji (`openAtSelected`). Szewron (tylko dla myszy, `aria-hidden`) przełącza listę bez zabierania fokusu.
- **Zmiana `value` z zewnątrz w trakcie pisania** (np. reset wiersza): pole porzuca wpisany tekst i pokazuje nazwę nowej wartości (`shownValue` porównywane z `current` w trakcie renderu).
- **Formularz:** `required`/`requiredMessage` (domyślnie „Wybierz pozycję”) przez ten sam `useRequired` co `Select`; `name` wysyła ukryty input tylko dla wybranej pozycji z `options`. `form.reset()` czyści wpisany tekst i wraca do `defaultValue`.
- **Znane ograniczenie** (JSDoc w `combobox.tsx`): przed użyciem w `apps/web` trzeba sprawdzić klawiaturę ekranową iOS (lista liczy miejsce z layout viewport), rozmiar tekstu pola (`text-base`, inaczej iOS przybliża stronę) i cel dotyku szewronu (< 44 px). Dlatego w web na razie tylko `Select`.
- `use-listbox.ts` ma dla `Combobox` opcje `editable` i `optionKey` oraz metody `openAtSelected`, `openAt`, `highlight`.

## Zdjęcie potrawy (`RecipePhoto`)

Komponent `packages/ui/src/recipe-photo.tsx` (wejście `@sano/ui`, bez stanu, działa w Server Components). Decyzje w [ADR 008](../../decisions/008-recipe-images-garage.md).

- Zwykły `<img>` z `srcSet`, a nie `next/image`: wersje (miniatura 192 px, 480, 960 i 1600 px) powstają przy wgraniu, więc optymalizator Next nie miałby czego robić, a własny `loader` wymagałby komponentu klienckiego. Dyrektywa `eslint-disable` przy `<img>` ma uzasadnienie w komentarzu.
- Pakiet UI nie zna `core`: komponent dostaje gotowe `source` (`src` i opcjonalny `srcSet`), które liczy `recipeImageSources(imageUrl, "thumb" | "full")` z `@sano/core/format` (`packages/core/src/presentation/recipe-image.ts`). `thumb` daje tylko `src` z `_192x192`; `full` daje `src` = wersja 960 px i `srcSet` `…_480w 480w, …_960w 960w, …1600w`. Adres spoza schematu (np. wpisany ręcznie w bazie) przechodzi bez zmian, więc nawet wtedy zdjęcie się pokaże.
- Dwa rozmiary:
  - `full`: ramka 4:3 na pełną szerokość, `object-cover` (zdjęcie jest przycinane do kadru, nie rozciągane), `alt` podawany przez wywołującego (np. „Zdjęcie: Owsianka z jabłkiem”), `sizes` z szerokością na ekranie (web: `(min-width: 28rem) 26rem, calc(100vw - 2rem)`, admin: `20rem`);
  - `thumb`: kwadrat 64 px (`size-16`), ozdobny (`alt=""`), bo nazwę czyta się z tekstu obok.
- `priority` (tylko ekran przepisu): `loading="eager"` i `fetchPriority="high"`; domyślnie `loading="lazy"` i `decoding="async"`. Atrybuty `width`/`height` (1600×1200 albo 64×64) dają przeglądarce proporcje przed załadowaniem CSS, a ramka i tak ma stały kształt, więc układ nie skacze.
- Brak zdjęcia: `PlateIllustration` (talerz ze sztućcami rysowany „długopisem” w `currentColor`, listek w kolorze marginesu, `aria-hidden`). W rozmiarze `full` z napisem „Brak zdjęcia”, w `thumb` sama grafika. Grafika jest wspólna dla wszystkich ekranów, więc brak zdjęcia wygląda celowo.
- Liczby i podpisy w komunikatach o limitach (`formatMegabytes`, `formatMegapixels` w `packages/core/src/presentation/format.ts`) to zwykłe formatery z `@sano/core/format`, żeby limit 10 MB i 50 Mpx wypisywał się z jednego źródła (`packages/domain/src/recipes/recipe-image.ts`).
- Nagłówek `RECIPE_IMAGE_CACHE_CONTROL` (`public, max-age=31536000, immutable`) i ścieżka `RECIPE_IMAGE_PATH` (`/zdjecia/`) też leżą w `@sano/core/format`: format importują także komponenty klienckie, a nazwy plików i adresy muszą być jednakowe w zapisie, odczycie i wyświetlaniu.

## Filtry list w adminie

Dotyczy list przepisów (`/`, [przepisy, UC-A7](../konteksty/przepisy.md#uc-a7-przegląd-przepisów)) i produktów (`/produkty`, [katalog, UC-A1](../konteksty/katalog.md#uc-a1-przegląd-i-filtrowanie-produktów)).

- Pole „Szukaj” i listy `Select` (`name="status"`, przy przepisach też `name="grupa"`, opcja pusta „Wszystkie”, `defaultValue` z adresu, opcje statusu `STATUS_SELECT_OPTIONS` z `features/status/status.ts`) to formularz GET (`next/form`).
- Wysyłka tylko przyciskiem „Filtruj”, zmiana listy niczego nie wysyła (decyzja użytkownika 2026-12-03). Dzięki temu nie ma problemu z ukrytym inputem, który nie emituje `change`.
- `key` z wartością (np. `key={"s-"+status}`) odtwarza pole po nawigacji (np. „Wyczyść”, wstecz), żeby pokazywało stan z adresu.
- Id pól mają przedrostek strony (`recipe-filter-*`, `product-filter-*`), bo Next trzyma poprzednią stronę w DOM (`<Activity>`) i te same id na dwóch stronach wiązałyby etykietę z ukrytym polem.
- Przed hydratacją lista się nie rozwija (to komponent kliencki), ale formularz wysyła wartości z adresu. Akceptowalne, bo admin to narzędzie desktopowe z JS ([drobne ustalenia](../decyzje.md#drobne-ustalenia)).

## Linki do słowników z formularzy admina

Formularze produktu i przepisu mają linki do słowników: miary (`/miary`, w formularzu produktu), grupy (`/grupy`) i produkty (`/produkty`, w formularzu przepisu). Zwykły `Link` gubił niezapisane pola, więc linki otwierają słownik w nowej karcie (`apps/admin/src/features/forms/dictionary-link.tsx`).

- `DictionaryLink`: `<a target="_blank" rel="noopener">` ze strzałką „↗” (`aria-hidden`) i tekstem „(otwiera się w nowej karcie)” w `sr-only`, żeby czytnik ogłosił nową kartę. Kliknięcie ustawia flagę modułową `dictionaryOpened` (zostaje do przeładowania strony: w drugiej karcie można dodać kilka pozycji i wracać kilka razy).
- `useDictionaryOnReturn(fromServer, load, merge)`: po powrocie do karty (`visibilitychange`) albo okna (`focus`, słownik w osobnym oknie) woła Server Action `load` i podmienia listę. Odświeża tylko wtedy, gdy kliknięto `DictionaryLink`, a dwa zdarzenia z jednego powrotu (przeglądarka wysyła oba) dają jeden odczyt (`RETURN_DEDUPE_MS` = 1000 ms). Wywołanie idzie w `startTransition`, a obsługa w `useEffectEvent`, więc nasłuch jest podpięty raz. Gdy `fromServer` się zmieni (nowe dane strony po własnym zapisie), lista wraca do danych strony (wzorzec „stan z propsów”). Błąd odczytu jest połykany: zostaje poprzednia lista, a zapis i tak sprawdzi dane.
- Odświeża się lista, nie strona: ukryte pola, wpisany tekst, klucz formularza (`recipe.version`, `fieldsKey` produktu) i `version` w żądaniu zostają. Gdy ktoś inny zmieni przepis w międzyczasie, nadal skończy się to konfliktem przy zapisie ([UC-A9](../konteksty/przepisy.md#uc-a9-edycja-przepisu)), a nie cichym nadpisaniem.
- Server Actions tylko do odczytu: `loadMeasureUnitsAction` (`features/products/actions.ts`, `catalog.measureUnits.list`) i `loadRecipeOptionsAction` (`features/recipes/actions.ts`, `recipes.form`, zwraca tylko `groups` i `products`). Nie są nowymi operacjami fasady.
- `recipe-form.tsx#keepMissingProducts` (`merge` dla przepisu): produkt, który wypadł z odświeżonej listy (np. zarchiwizowany w innej karcie), zostaje jako niewybieralny (`selectable: false`), więc wiersz, w którym już jest wybrany, dalej go pokazuje, a zapis zgłosi go przy polu. Usunięta grupa po prostu znika z wyboru.
- Wariant `live` ostrzeżenia kcal nie ma linku do ustawień: przejście w tej samej karcie gubiłoby pola, a ustawienia nie są słownikiem odświeżanym po powrocie ([katalog, UC-A3](../konteksty/katalog.md#uc-a3-edycja-szkicu-produktu-i-kontrola-kcal)).

## Dostępność i język

UI po polsku. Elementy wspólne obu aplikacji:

- `<main id={MAIN_CONTENT_ID}>` i `SkipLink` (przejście do treści), `aria-current` w nawigacji.
- Link do słownika w nowej karcie (`DictionaryLink`) ma „↗” ukryte przed czytnikiem i tekst „(otwiera się w nowej karcie)” tylko dla niego ([opis](#linki-do-słowników-z-formularzy-admina)).
- Przycisk z samą ikoną ma `aria-label` (nazwa dla czytnika) i `title` (podpowiedź dla myszy). Ikony SVG są `aria-hidden`.
- Błąd pola tekstowego (`TextField`) jest powiązany z polem przez `aria-invalid` i `aria-describedby`; komunikat pustego pola wymaganego w listach i błędy akcji (np. pod przyciskami stanu posiłku) mają `role="alert"`; ostrzeżenia na żywo przez stale obecny region `role="status"` ([katalog, UC-A3](../konteksty/katalog.md#uc-a3-edycja-szkicu-produktu-i-kontrola-kcal)).

W web dodatkowo: `<output>` dla liczby porcji na ekranie przepisu, nazwy przycisków z kontekstem („Śniadanie: zjedzony”, „Śniadanie: zmień przepis”), przełączniki stanu z `aria-pressed`, zablokowany „Zjedzony” z `aria-disabled` i jedną podpowiedzią na dzień (`aria-describedby`), tabela makro dnia z `th scope`, pasek celu `aria-hidden` (liczby są w tekście), pominięty posiłek w kolorze `muted` bez `opacity` (kontrast ≥ 4,5:1).

Czytników ekranu (NVDA, VoiceOver) nie sprawdzano, tylko drzewo dostępności w Playwright ([otwarte pytania](../otwarte-pytania.md)).

## Instalacja i brak sieci (PWA)

### UC-W12. Instalacja aplikacji web na telefonie i brak sieci

- Aktor: domownik z telefonem w tailnecie Tailscale. Cel: mieć Sano jako ikonę na ekranie początkowym, uruchamianą bez paska przeglądarki, a gdy serwer jest nieosiągalny, zobaczyć zrozumiały komunikat zamiast błędu przeglądarki.
- Warunki wstępne: web otwarty po HTTPS (`https://<host>.ts.net/`, po `pnpm https:serve`, [wymagania](../przeglad.md#wymagania-niefunkcjonalne)) w buildzie produkcyjnym. Service worker nie działa na HTTP poza `localhost`, więc porty 7410 w LAN pozostają zwykłą stroną.
- Scenariusz główny (instalacja):
  1. Strona ładuje się, `ServiceWorkerRegistration` (w `layout.tsx`) rejestruje `/sw.js?v=<wersja web>-<build>` z `scope: "/"` i `updateViaCache: "none"`.
  2. Zdarzenie `install`: SW pobiera `/offline` (`cache: "no-store"`), wyciąga z jej HTML adresy `/_next/static/…`, dopisuje fonty z `url(…)` w plikach CSS i ikony (`/icons/icon-192.png`, `icon-512.png`), zapisuje to w cache `sano-web-<wersja>-<build>`, a sam HTML `/offline` na końcu. Potem `skipWaiting`.
  3. Zdarzenie `activate`: usuwa cache o prefiksie `sano-web-` innym niż bieżący i woła `clients.claim`, więc przejmuje otwarte karty od razu.
  4. Użytkownik dodaje aplikację do ekranu początkowego (Android: Chrome, instalacja z manifestu `app/manifest.ts`; iOS: Safari „Do ekranu początkowego”, nazwa i tryb z `appleWebApp` oraz `apple-icon.png`). Ikona i kolor paska pochodzą z `icon.svg` i `THEME_COLOR`.
- Scenariusz główny (brak sieci): każda nawigacja (`request.mode === "navigate"`) idzie do sieci przez `networkOrOffline`. Jeśli `fetch` rzuci błąd, nie przyjdą nagłówki w 10 s (`NETWORK_TIMEOUT_MS`, uśpiony serwer) albo odpowiedź ma status 502/503/504 (`tailscale serve` przy zatrzymanym kontenerze web), SW zwraca zapisaną `/offline` pod tym samym adresem. Przycisk „Spróbuj ponownie” (`RetryButton`, `location.reload()`) ponawia właśnie ten adres.
- Scenariusze alternatywne i błędy:
  - Limit 10 s liczy się tylko do nagłówków i timer jest kasowany po ich nadejściu, bo strony dosyłają treść strumieniem (Cache Components); przerwanie w trakcie ucięłoby stronę.
  - Instalacja SW nie powiedzie się, gdy `/offline` zwróci inny status niż 2xx (`Nie można pobrać /offline: <status>`) albo brakuje któregoś pliku (`cache.addAll`): wtedy brak nowego SW i brak zapisanej strony (HTML trafia do cache na końcu, więc nie ma strony bez jej plików).
  - Gdy cache jest pusty, `offlinePage` zwraca zwykły tekst „Brak połączenia z Sano. Sprawdź internet i spróbuj ponownie.” (status 503).
  - Żądania inne niż GET i inne domeny SW pomija. Pliki `/_next/static/` i `/icons/` podaje z cache, a jeśli ich tam nie ma, pobiera z sieci. Server Actions (POST) idą bez zmian, więc bez sieci zakończą się błędem sieci, nie stroną offline.
  - `next dev`: rejestracja wyrejestrowuje stare SW (zostały po buildzie produkcyjnym na tym samym adresie), żeby nie podawały stron dev.
  - Awaria samego SW: wyłącznik awaryjny to podmiana `sw.js` na wersję, która w `activate` czyści cache i woła `self.registration.unregister()`.
- Wynik: ikona na ekranie, a przy braku sieci strona „Brak połączenia”. Telefon nie przechowuje planu ani przepisów, więc nigdy nie pokazuje nieaktualnych danych. Każdy build ma nowy adres SW i cache, więc telefony dostają nową stronę offline i ikony bez podbijania wersji ([wydania](wydania.md#gdzie-widać-wersję)).
- Gdzie: `apps/web/src/app/layout.tsx` (`ServiceWorkerRegistration`, `appleWebApp`) → `apps/web/src/features/pwa/service-worker-registration.tsx` → `apps/web/public/sw.js` (`precacheOfflinePage`, `networkOrOffline`, `offlinePage`) → `apps/web/src/app/offline/page.tsx` + `features/pwa/retry-button.tsx`. Brak use case'u ani domeny: to warstwa przeglądarki i konfiguracji.

### Manifest, ikony, nagłówki

| Element           | Gdzie                                                                                                                             | Jak działa                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Manifest          | `apps/web/src/app/manifest.ts`                                                                                                    | Next serwuje `/manifest.webmanifest`: `name`/`short_name` „Sano”, `lang: "pl"`, `start_url` i `scope` `/`, `display: "standalone"`, `background_color` i `theme_color` = `THEME_COLOR` (`packages/ui/src/index.ts`), cztery wpisy ikon (192 i 512, po jednym „any” i „maskable” z tego samego pliku, bo znak mieści się w strefie po przycięciu do koła)                           |
| Ikony             | `apps/web/src/app/icon.svg`, `apps/admin/src/app/icon.svg`; generator `apps/web/scripts/pwa-icons.mts` (`pnpm pwa:icons` z roota) | `sharp` renderuje SVG (density 288, spłaszczenie na `#fbfcfd`) do `public/icons/icon-192.png`, `icon-512.png`, `app/apple-icon.png` (180 px, iOS bez przezroczystości), `app/favicon.ico` (16/32/48, zapis ręczny jako ICO z PNG-ami) i `apps/admin/src/app/favicon.ico`. Wynik jest w repo, build nie generuje ikon. `sharp` jest devDependency web, bo stąd skrypt go rozwiązuje |
| Nagłówek `/sw.js` | `apps/web/next.config.ts#headers`                                                                                                 | `Cache-Control: no-cache`, żeby przeglądarka zawsze sprawdzała nowy SW                                                                                                                                                                                                                                                                                                             |
| `APP_BUILD_ID`    | `apps/web/next.config.ts`                                                                                                         | `process.env.SANO_BUILD_ID ??= Date.now().toString(36)`: ustawiany raz na build i przekazywany procesom roboczym przez `process.env`; wpisany do kodu przez `env`, czytany w `service-worker-registration.tsx` jako `SW_VERSION = <APP_VERSION>-<build>` (w dev „dev”)                                                                                                             |
| Strona `/offline` | `apps/web/src/app/offline/page.tsx`                                                                                               | Statyczna: bez bazy, ciasteczek i `connection()`, bo jej HTML trafia do cache raz na build                                                                                                                                                                                                                                                                                         |

## Gdzie w kodzie

| Co                 | Pliki                                                                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Motyw, fonty       | `packages/ui/src/theme.css`, `docs/decisions/003-ui-theme.md`                                                                                                                                                                                                       |
| Listy wyboru       | `packages/ui/src/select/*`, wejście `packages/ui/src/select.ts`                                                                                                                                                                                                     |
| Dolny pasek        | `apps/web/src/features/navigation/main-navigation.tsx`, `tab-bar.tsx`, `apps/web/src/app/(app)/layout.tsx`                                                                                                                                                          |
| PWA web            | `apps/web/src/app/manifest.ts`, `apps/web/public/sw.js`, `apps/web/src/features/pwa/*`, `apps/web/src/app/offline/page.tsx`, `apps/web/scripts/pwa-icons.mts`, `scripts/https-serve.sh`, `docs/decisions/009-pwa-https.md`                                          |
| Zdjęcie potrawy    | `packages/ui/src/recipe-photo.tsx` (`RecipePhoto`, `PlateIllustration`), `packages/core/src/presentation/recipe-image.ts` (`recipeImageSources`, `RECIPE_IMAGE_CACHE_CONTROL`), `formatMegabytes` i `formatMegapixels` w `packages/core/src/presentation/format.ts` |
| Strona robocza     | `apps/admin/src/app/komponenty/page.tsx`, `apps/admin/src/features/ui-showcase/*` (`select-showcase.tsx`, `photo-showcase.tsx`)                                                                                                                                     |
| Linki do słowników | `apps/admin/src/features/forms/dictionary-link.tsx` (`DictionaryLink`, `useDictionaryOnReturn`), `loadMeasureUnitsAction` w `features/products/actions.ts`, `loadRecipeOptionsAction` w `features/recipes/actions.ts`                                               |
| Filtry             | `apps/admin/src/features/recipes/recipe-filters.tsx`, `apps/admin/src/features/products/product-filters.tsx`                                                                                                                                                        |
| Zasady pakietu     | `packages/ui/CLAUDE.md`, plan kolejnych komponentów `tasks/ui-backlog.md`                                                                                                                                                                                           |

## Na rozmowie

- Własne listy wyboru nie dodają użytkownikowi nowej funkcji. Dają jeden wygląd we wszystkich formularzach i lepszą obsługę z klawiatury i czytnika ekranu. Zakres był wydzielony i sprawdzany osobno na stronie roboczej, zanim trafił do formularzy, żeby nie mieszać go ze zmianami funkcjonalnymi.
- Koszt: ok. 1700 linii i własna obsługa IME, `aria-live` i fokusu zamiast darmowych zachowań przeglądarki, bez testów automatycznych.
- Kolejność obsługi zdarzeń rozwiązałem fazami zdarzenia (capture przed zwykłym nasłuchem), nie timerem: przy zdarzeniu z przeglądarki `queueMicrotask` nie czeka na pozostałe nasłuchy.
- Zdjęcie potrawy to jeden wspólny komponent (`RecipePhoto`), użyty na ekranie przepisu, w listach i w panelu admina, razem z własną grafiką zastępczą w stylu zeszytu. Dzięki temu brak zdjęcia wygląda celowo, a układ ekranów nie skacze po załadowaniu. Wybrałem zwykły `<img>` z kilkoma rozmiarami zamiast `next/image`, bo wersje zdjęć powstają już przy wgraniu ([decyzja 13](../decyzje.md)).
