# Architektura

## Przegląd

Monorepo w jednym stacku: Next.js (App Router) + TypeScript, bez osobnego backendu. `apps/web` to aplikacja użytkownika (mobile-first). To PWA (ADR 009): manifest, ikony i ręczny service worker, który bez sieci pokazuje stronę „Brak połączenia”. Docelowo działa także offline dla zapisanego tygodnia i synchronizuje zmiany z bazą po powrocie sieci (osobne zadanie, tasks/todo.md). `apps/admin` to panel do zarządzania przepisami, składnikami, zamiennikami i grupami. Obie aplikacje czytają i zapisują dane w PostgreSQL po stronie serwera (Server Components / Server Actions) przez fasady `packages/core` (`getWebCore()`, `getAdminCore()`, ADR 004); tylko core korzysta z klienta Prisma z `packages/db`. Przeliczanie porcji i makroskładników to czysta logika w `packages/domain`. Całość działa w Docker Compose na lokalnym serwerze, dostępnym tylko przez VPN.

## Moduły

| Katalog                             | Odpowiedzialność                                                                                                                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`                          | Next.js (PWA, ADR 009): profil (ciasteczko, cel kcal, szablon posiłków), tydzień pon–nd z kalendarzem i plan wybranego dnia, wybór przepisu do posiłku przez grupy, szczegóły przepisu z podglądem zamienników       |
| `apps/admin`                        | Next.js: CRUD przepisów, składników (produktów), zamienników i grup oraz upload zdjęć potraw (ADR 008). MVP bez logowania                                                                                            |
| `packages/core`                     | Wspólny backend: use case'y w modułach kontekstów (application), repozytoria Prisma (infrastructure), fasady `@sano/core/web` i `@sano/core/admin` (ADR 004), `@sano/core/format` i `@sano/core/preview` dla klienta |
| `packages/domain`                   | Domena DDD: konteksty catalog, recipes, meal-planning; value objects; serwis `scaleRecipe`; porty repozytoriów                                                                                                       |
| `packages/db`                       | Schemat Prisma, migracje, klient, seed                                                                                                                                                                               |
| `packages/ui`                       | Wspólny theme (tokeny Tailwind 4, fonty) i komponenty bez stanu; ADR 003                                                                                                                                             |
| `docker-compose.yml` + `Dockerfile` | Kontenery: postgres, migrate, web, admin                                                                                                                                                                             |

## Model domeny (wstępny)

Wyprowadzony z wymagań i zrzutów w `docs/reference/screens/`. Nazwy encji mogą się zmienić. Zmiany zapisujemy tutaj.

- **Product (składnik bazowy)**: nazwa, wartości odżywcze na 100 g (kcal, białko, tłuszcze, węglowodany), opcjonalne miary domowe z wagą (np. `sztuka = 160 g`, `łyżeczka = 5 g`, `szklanka = 250 g`). Niezmienniki: nazwa 1–100 znaków, kcal ≤ 900, każde makro ≤ 100 g i suma makro ≤ 100 g na 100 g, każda miara ze słownika najwyżej raz, waga > 0.
  - **Cykl życia (decyzja 2026-11-27), tylko do przodu:** `DRAFT` (szkic) → `PUBLISHED` (opublikowany) → `ARCHIVED` (archiwalny). Szkic jest edytowalny, nie trafia do przepisów i tylko jego można usunąć. Opublikowany można wybrać w przepisie, ale nie da się go już edytować (poprawka = nowy produkt + archiwizacja starego). Archiwalny jest tylko do odczytu, niedostępny dla nowych przepisów, a istniejące przepisy nadal go pokazują. Bez powrotów (na przyszłość: operacja masowa „podmień archiwalny produkt na wybrany” w przepisach).
  - **Kontrola kcal:** ostrzeżenie (nie blokada), gdy kcal odbiegają od wyliczonych z makro (4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu) o więcej niż próg z ustawień. Różnice poniżej 10 kcal pomijamy (warzywa: błonnik i zaokrąglenia etykiet). W formularzu admina liczy się na żywo z wpisanych pól (`previewProductKcal` w `@sano/core/preview`), a dla opublikowanego i archiwalnego produktu ostrzeżenie liczy się z zapisanych wartości. Podgląd nie ostrzega, gdy wartości przekraczają limity produktu (`isPlausiblePer100g`), bo wtedy zapis i tak pokaże błąd.
  - **Odczyt a zapis:** pełne reguły sprawdzamy przy tworzeniu i edycji (`Product.create`). Produkt odczytany z bazy (`Product.restore`) przechodzi tylko twarde sprawdzenia (znany status, nieujemne wartości), żeby zaostrzenie reguły albo ręczny wpis w bazie nie wyłączył web.
  - **Równoległe zapisy:** zmiana istniejącego produktu zapisuje się tylko wtedy, gdy w bazie ma nadal status odczytany przed zmianą (inaczej „odśwież stronę”), więc równoległa edycja nie cofnie publikacji.
- **MeasureUnit (słownik miar, decyzja 2026-11-30)**: sama nazwa miary domowej (sztuka, łyżka, szklanka). Miara produktu (`HouseholdMeasure`) wskazuje pozycję słownika i ma własną wagę, bo waga zależy od produktu (łyżka mąki ≠ łyżka oleju). Zmiana nazwy w słowniku działa od razu we wszystkich produktach i przepisach; usunąć można tylko nieużywaną.
- **Recipe (przepis)**: nazwa, zdjęcie, czas przygotowania, czas łączny, **bazowa liczba porcji**, kroki (lista, zwykły tekst: decyzja 2026-11-30), wskazówki, **co najmniej jedna grupa**, opcjonalne **sekcje**, ocena.
  - **Sekcje (`RecipeSection`, decyzja 2026-12-10):** dodatkowe części przepisu, np. „Sos czosnkowy”, „Dip”, „Marynata”. Nazwę admin wpisuje dowolnie (bez słownika, bez limitu długości i liczby sekcji: zaufanie do admina). Sekcja ma własne składniki (z zamiennikami) i własne kroki (opcjonalne). Część główna zostaje w przepisie (`Recipe.steps` i składniki z `sectionId = null`), więc przepis bez sekcji działa jak dawniej. Wskazówki, czasy i porcje są wspólne. Porcje są jedne dla całego przepisu: gramy sekcji podaje się dla bazowej liczby porcji i przelicza tą samą proporcją, a **makro sekcji wchodzi do makro przepisu** (sos też się je), także w planie dnia. W web sekcje są po części głównej, w kolejności z admina, z podtytułem w składnikach i w krokach (numeracja od 1 w każdej).
  - **Cykl życia (decyzja 2026-11-30), tylko do przodu:** `DRAFT` → `PUBLISHED` → `ARCHIVED`. Szkic może być niepełny, jest niewidoczny w web (ekran przepisu daje 404) i tylko jego można usunąć. Publikacja wymaga co najmniej jednego składnika i jednego kroku w części głównej oraz co najmniej jednego składnika w każdej sekcji. Opublikowany **można edytować** (inaczej niż produkt), ale musi zostać pełny. Archiwalny jest tylko do odczytu, nie ma go na listach w web (lista, „Zmień przepis”), ale otwiera się pod bezpośrednim adresem (stare plany dni). Istniejące przepisy po migracji `recipe_status` są opublikowane.
  - **Reguły zapisu (`Recipe.create`):** nazwa 1–100 znaków, czasy całkowite 0–1440 min, łączny ≥ przygotowania, porcje 1–20, kroki i wskazówki niepuste, gramy > 0, produkt najwyżej raz jako składnik **w danej części** (oliwa może być i w głównej, i w sosie), zamiennik inny niż jego składnik i najwyżej raz przy nim. Produkt może być jednocześnie składnikiem i zamiennikiem innego składnika (decyzja 2026-11-30). Nazwa sekcji niepusta i unikalna w przepisie bez rozróżniania wielkości liter.
  - **Reguły zależne od katalogu (`checkRecipeProducts`):** nowy w przepisie produkt musi być opublikowany; archiwalny (albo szkic) zostaje tylko w swojej dotychczasowej roli (składnik, jeśli był składnikiem; zamiennik tego samego składnika), żeby edycja nie wymuszała wymiany, ale produkt nie trafiał w nowe miejsca. Miara musi należeć do produktu z tego samego wiersza. Naruszenia mają ścieżki pól (`ingredients.2.measureId`, w sekcji `sections.0.ingredients.1.productId`), więc formularz pokazuje je przy wierszu. Role liczymy w obrębie części: archiwalny produkt z części głównej nie trafi do sekcji (i odwrotnie). Sekcje dostają nowe id przy każdym zapisie, więc z zapisaną wersją wiążemy je po nazwie (bez rozróżniania wielkości liter); sekcja przemianowana albo nowa wymaga opublikowanych produktów.
  - **Zapis agregatu:** grupy, sekcje, składniki i zamienniki zastępowane w całości w jednej transakcji (nic spoza przepisu nie wskazuje na ich id; omija to `@@unique([recipeId, sectionId, productId])` przy zamianie produktów między wierszami). Część główną (`sectionId = null`) pilnuje osobny indeks częściowy `@@unique([recipeId, productId], where: { sectionId: null })` (preview Prisma `partialIndexes`), bo w Postgresie NULL ≠ NULL. Składnik wskazuje sekcję złożonym kluczem `(sectionId, recipeId)`, więc nie trafi do sekcji innego przepisu. Składniki i zamienniki zapisujemy dwoma `createMany` (id nadaje domena), żeby duży przepis nie przekroczył limitu czasu transakcji. Formularz zawsze wysyła pełne listy składników i sekcji (brak listy w żądaniu = błąd, nie skasowanie). Równoległe zapisy jak przy produkcie: zmiana tylko przy niezmienionym statusie.
- **RecipeGroup (grupa przepisów, decyzja 2026-11-30)**: słownik **etykiet**, np. „Śniadania”, „Obiady”, „Do 450 kcal”. Przepis ma co najmniej jedną grupę i może mieć kilka (tabela `RecipeGroupMember`), bo np. dzieli przedział kalorii z innymi przepisami. Grupy bez statusu i bez ustawianej kolejności (lista po nazwie). Zmiana nazwy działa od razu w web. Usunięcie grupy odpina ją od przepisów, ale tylko wtedy, gdy każdy przepis zachowa inną grupę i żaden szablon posiłków profilu jej nie używa; w zapisanych dniach planu grupa posiłku jest wtedy odpinana.
  - **Rola w web:** web nie ma ogólnej listy przepisów. Ekran główny to plan dnia profilu z posiłkami; posiłek ma grupę z szablonu profilu, a wybór przepisu pokazuje tylko przepisy tej grupy, z wyszukiwarką, bez przełączania na inne grupy (decyzja 2026-12-02). Regułę pilnuje domena (`DayPlan.chooseRecipe`): przepis spoza grupy posiłku zostaje odrzucony. Posiłek, którego grupę usunięto ze słownika, nie przyjmie nowego przepisu. Przepis, który już jest w posiłku, zostaje, nawet jeśli później wypadnie z grupy.
- **RecipeIngredient**: przepis × produkt (w części głównej albo w sekcji: `sectionId`), ilość w gramach dla bazowej liczby porcji i opcjonalnie miara domowa do wyświetlania (np. `2 x sztuka (320 g)`).
- **IngredientSubstitute (zamiennik)**: dla danego RecipeIngredient lista alternatywnych produktów z własną gramaturą (np. oliwa 10 g → olej rzepakowy 10 g; chleb żytni 60 g → chleb bezglutenowy 50 g). Zamiennik może mieć inną wagę niż oryginał i własną miarę domową. **Tylko do podglądu**: użytkownik go nie wybiera i nie wpływa on na makro przepisu. Gramatura zamiennika jest dobierana tak, żeby jego makro (głównie kcal) było zbliżone do oryginału. Admin wpisuje ją ręcznie i dostaje ostrzeżenie (`checkSubstituteKcal`), gdy kcal zamiennika dla jego gramów odbiega od kcal składnika dla jego gramów o więcej niż próg tolerancji; różnic poniżej 10 kcal nie zgłaszamy (procent przy małych ilościach nic nie mówi). Próg to ustawienie aplikacji (domyślnie 10%), które admin zmienia w panelu.
- **AppSettings (ustawienia aplikacji)**: wartości konfiguracyjne edytowane w panelu admina i trzymane w bazie jako klucz–wartość (`AppSetting`). Każde ustawienie ma wartość domyślną w kodzie (`DEFAULT_APP_SETTINGS` w domenie), więc brak wiersza = wartość domyślna, a nowe ustawienie nie wymaga migracji. Dziś: próg ostrzeżenia kcal produktów (domyślnie 15%) i próg kcal zamienników (domyślnie 10%).
- **Profile (profil, decyzja 2026-12-01, ADR 005)**: osoba planująca posiłki, bez logowania: nazwa, **dzienny cel kcal**, **szablon posiłków**. Zakłada i przełącza go użytkownik w web; wybrany profil w ciasteczku.
- **Szablon posiłków (`ProfileMeal`)**: posiłki profilu w kolejności (1–8), każdy z **nazwą** (np. „Śniadanie”), **porą** i **wymaganą grupą przepisów** (z niej „Wybierz przepis”). Nowy dzień powstaje z szablonu przy pierwszej zmianie; zmiana szablonu nie rusza zapisanych dni.
- **DayPlan (plan dnia)**: profil × data (unikalne), posiłki skopiowane z szablonu. Suma kcal porównywana z celem kcal profilu. Dzień wybiera użytkownik (decyzja 2026-12-02): strona główna pokazuje tydzień pon–nd z zaplanowanymi kcal i kalendarz z dowolną datą; przeszłe dni są edytowalne. Data nie trafia do adresu (wybrany dzień w ciasteczku sesyjnym, domyślnie „dziś” w strefie `Europe/Warsaw`). Zmiany planu odsyłają dzień, profil i wersję szablonu z ekranu, więc nie trafią w inny dzień ani profil niż widoczny.
- **MealSlot (posiłek)**: pozycja w dniu, kopia nazwy, pory i grupy z szablonu, wybrany przepis (pusty, dopóki użytkownik nie wybierze: bez losowania), **stan** (zaplanowany / zjedzony / pominięty, z cofnięciem i wprost zjedzony ↔ pominięty; zjedzony tylko z przepisem i tylko dziś albo wstecz, pominięty zawsze; wybór przepisu dla pominiętego przywraca go do planu, zjedzony zostaje zjedzony; odczyt z bazy traktuje zjedzony bez przepisu jak zaplanowany, ADR 005 pkt 7). **Posiłek to zawsze 1 porcja przepisu** (decyzja 2026-12-02, `MEAL_SERVINGS`, kolumna porcji usunięta migracją `drop_meal_slot_servings`): liczba porcji istnieje tylko na ekranie przepisu, do policzenia składników do przygotowania. **Pora** (`MealTime`): przedział od–do, w którym należy zjeść, konkretna godzina albo „dowolna pora dnia”. „Spożyte kcal” liczymy tylko z posiłków zjedzonych, „zaplanowane” ze wszystkich poza pominiętymi (zjedzone też). Podsumowanie dnia: spożyte na tle celu (główna liczba), zaplanowane z komunikatem względem celu (`compareWithKcalGoal`: poniżej / osiąga / ponad, tolerancja w domenie) i makro spożyte / zaplanowane.
- **Dzienny cel kcal**: na profil (decyzja 2026-12-01), ustawiany w web na ekranie profilu.
- Referencja UX: `docs/reference/screens/08-day-plan.png` (decyzje zakresu z 2026-11-26: pasek tygodnia, cel kcal, Zjedzony/Pomiń, pora posiłku; lista zakupów po MVP; aktywność, nawodnienie i kroki poza zakresem).
- Dane użytkownika (później): ulubione przepisy, prywatna notatka do przepisu, ocena przepisu.

## Przeliczanie porcji

- Źródłem prawdy są gramy dla bazowej liczby porcji przepisu.
- Gramy po przeliczeniu: `gramy_bazowe × porcje / porcje_bazowe`.
- Miara domowa: `gramy / waga_miary`, zaokrąglona do czytelnej wartości (np. 0,5; 1; 1,5). Gramy w nawiasie pokazujemy zawsze.
- Makro posiłku liczymy z gramów każdego składnika: `wartość_na_100g × gramy / 100`, a potem sumujemy. Do sumy wchodzą składniki części głównej i wszystkich sekcji (sos, dip…), zamienniki nie wchodzą.
- Sekcje przeliczamy tą samą proporcją porcji co część główną (jeden licznik porcji na ekranie przepisu).
- Zamienniki przeliczamy tą samą regułą co składniki (gramy, miara domowa, makro dla danej ilości), żeby podgląd pokazywał ilości dla wybranej liczby porcji. Na ekranie przepisu makro składników i zamienników pokazujemy **na 100 g** (decyzja z 2026-11-27): porównanie zamiennika z oryginałem odbywa się na 100 g. Ostrzeżenie kcal zamiennika w adminie liczy `checkSubstituteKcal` z wartości na 100 g i gramów obu wierszy.
- Na ekranie przepisu pokazujemy makro **na jedną porcję**.
- Ekran przepisu startuje od bazowej liczby porcji. Gdy jest większa niż 1, licznik porcji stale pokazuje „Zalecana liczba porcji: N” (decyzja 2026-12-03), także po zmianie −/+: przepis rozpisany na kilka porcji (np. danie robione dla kilku osób) nie musi dać się sensownie zrobić w jednej.
- W planie dnia posiłek = 1 porcja przepisu (`summarizeDay` z `MEAL_SERVINGS`). Zmiana porcji na ekranie przepisu (`?porcje=N`) przelicza tylko gramy do przygotowania i niczego nie zapisuje w planie.
- **Podgląd w formularzu admina (decyzja 2026-11-30): na żywo**, w trakcie edycji. Te same reguły domeny (`nutritionPerServing`, `checkSubstituteKcal`) przez klienckie wejście `@sano/core/preview`, które tylko zamienia tekst z pól na liczby. Niepełne wiersze są pomijane z informacją.
- Zaokrąglamy dopiero przy wyświetlaniu, nigdy w trakcie obliczeń.

## Przepływ danych

Osobnego serwisu API nie ma (ADR 001). Każda aplikacja to jeden proces Next.js (w Dockerze `node server.js`), który renderuje strony i obsługuje Server Actions. Backend to `packages/core` uruchamiany wewnątrz tego procesu:

```
przeglądarka: komponenty klienckie (formularze, edytor składników)
   │            podgląd na żywo: @sano/core/preview → domena (bez danych z bazy)
   │  HTML (Server Components) / POST (Server Action)
   ▼
serwer Next.js (apps/web, apps/admin): strona albo akcja, tylko wejście/wyjście
   │  getWebCore() / getAdminCore()   ← fasada aplikacji (ADR 004)
   ▼
packages/core: moduły kontekstów → use case'y (zod) → porty repozytoriów
   │                                     │
   ▼                                     ▼
packages/domain (reguły, przeliczenia)   infrastructure/prisma → PostgreSQL
```

- Odczyt: Server Component → fasada → use case → repozytorium → PostgreSQL. Obliczenia przez `packages/domain`.
- Zapis: formularz / komponent kliencki → Server Action (publiczny endpoint `POST`) → fasada → use case (walidacja zod, reguły domeny) → repozytorium.
- Route Handlers tylko tam, gdzie potrzebny jest zwykły endpoint HTTP. Dziś jeden: `GET /zdjecia/[plik]` w web i adminie, plik zdjęcia potrawy z magazynu S3 z `Cache-Control: immutable` (ADR 008). Upload zdjęcia idzie Server Action, nie Route Handlerem. Service worker (`public/sw.js`) nie ma własnych endpointów: strony bierze z sieci, a bez sieci podaje zapisaną `/offline` (ADR 009).
- Admin to osobna aplikacja i osobny kontener, więc da się go zabezpieczyć niezależnie od web.
  TODO: autoryzacja (użytkownicy i admin), dane planu offline w PWA (tryb offline tygodnia).

## Wdrożenie

- Docker Compose na lokalnym serwerze, dostęp tylko po VPN (docs/decisions/002-docker-deployment.md).
- HTTPS w VPN: `tailscale serve` na hoście (`pnpm https:serve`), web na 443, admin na 8443, certyfikat Let's Encrypt od Tailscale (ADR 009). Service worker wymaga HTTPS poza `localhost`.
- Dane Postgresa trzymamy na wolumenie `postgres-data`, a zdjęcia potraw w Garage (S3) na wolumenach `garage-meta` i `garage-data` (ADR 008).
- Konfiguracja przez zmienne środowiskowe, wzór w `.env.example`.

## Integracje zewnętrzne

Magazyn zdjęć potraw: Garage, serwer zgodny z S3, jako usługa w tym samym Docker Compose (ADR 008). Admin zapisuje kluczem z prawem zapisu, web czyta kluczem tylko do odczytu; przeglądarka dostaje pliki przez Route Handler aplikacji (`/zdjecia/[plik]`), nie bezpośrednio z Garage. Konfigurację (bucket, klucze) robi jednorazowa usługa `garage-init`, a sekrety dopisuje do `.env` `pnpm storage:env`.

## Miejsca wrażliwe

- Logika przeliczeń porcji i makro: każda zmiana wymaga testów.
- Migracje bazy.
- Brak autoryzacji w adminie: bezpieczeństwo zapewnia wyłącznie VPN.
