# Architektura

## Przegląd

Monorepo w jednym stacku: Next.js (App Router) + TypeScript, bez osobnego backendu. `apps/web` to aplikacja użytkownika (PWA, mobile-first), która ma działać także offline dla zapisanego tygodnia i synchronizować zmiany z bazą po powrocie sieci (tasks/todo.md). `apps/admin` to panel do zarządzania przepisami, składnikami, zamiennikami i grupami. Obie aplikacje czytają i zapisują dane w PostgreSQL po stronie serwera (Server Components / Server Actions) przez wspólny pakiet `packages/db`. Przeliczanie porcji i makroskładników to czysta logika w `packages/domain`. Całość działa w Docker Compose na lokalnym serwerze, dostępnym tylko przez VPN.

## Moduły

| Katalog                             | Odpowiedzialność                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web`                          | Next.js PWA: plan dnia, wybór przepisu do posiłku, szczegóły przepisu z podglądem zamienników                                               |
| `apps/admin`                        | Next.js: CRUD przepisów, składników (produktów), zamienników i grup; upload zdjęć. MVP bez logowania                                        |
| `packages/core`                     | Wspólny backend: use case'y (application), repozytoria Prisma (infrastructure), composition root `getCore()`, formatery `@sano/core/format` |
| `packages/domain`                   | Domena DDD: konteksty catalog, recipes, meal-planning; value objects; serwis `scaleRecipe`; porty repozytoriów                              |
| `packages/db`                       | Schemat Prisma, migracje, klient, seed                                                                                                      |
| `packages/ui`                       | Wspólny theme (tokeny Tailwind 4, fonty) i komponenty bez stanu; ADR 003                                                                    |
| `docker-compose.yml` + `Dockerfile` | Kontenery: postgres, migrate, web, admin                                                                                                    |

## Model domeny (wstępny)

Wyprowadzony z wymagań i zrzutów w `docs/reference/screens/`. Nazwy encji mogą się zmienić. Zmiany zapisujemy tutaj.

- **Product (składnik bazowy)**: nazwa, wartości odżywcze na 100 g (kcal, białko, tłuszcze, węglowodany), opcjonalne miary domowe z wagą (np. `sztuka = 160 g`, `łyżeczka = 5 g`, `szklanka = 250 g`). Niezmienniki: nazwa 1–100 znaków, kcal ≤ 900, każde makro ≤ 100 g i suma makro ≤ 100 g na 100 g, każda miara ze słownika najwyżej raz, waga > 0.
  - **Cykl życia (decyzja 2026-11-27), tylko do przodu:** `DRAFT` (szkic) → `PUBLISHED` (opublikowany) → `ARCHIVED` (archiwalny). Szkic jest edytowalny, nie trafia do przepisów i tylko jego można usunąć. Opublikowany można wybrać w przepisie, ale nie da się go już edytować (poprawka = nowy produkt + archiwizacja starego). Archiwalny jest tylko do odczytu, niedostępny dla nowych przepisów, a istniejące przepisy nadal go pokazują. Bez powrotów (na przyszłość: operacja masowa „podmień archiwalny produkt na wybrany” w przepisach).
  - **Kontrola kcal:** ostrzeżenie (nie blokada), gdy kcal odbiegają od wyliczonych z makro (4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu) o więcej niż próg z ustawień. Różnice poniżej 10 kcal pomijamy (warzywa: błonnik i zaokrąglenia etykiet).
  - **Odczyt a zapis:** pełne reguły sprawdzamy przy tworzeniu i edycji (`Product.create`). Produkt odczytany z bazy (`Product.restore`) przechodzi tylko twarde sprawdzenia (znany status, nieujemne wartości), żeby zaostrzenie reguły albo ręczny wpis w bazie nie wyłączył web.
  - **Równoległe zapisy:** zmiana istniejącego produktu zapisuje się tylko wtedy, gdy w bazie ma nadal status odczytany przed zmianą (inaczej „odśwież stronę”), więc równoległa edycja nie cofnie publikacji.
- **MeasureUnit (słownik miar, decyzja 2026-11-30)**: sama nazwa miary domowej (sztuka, łyżka, szklanka). Miara produktu (`HouseholdMeasure`) wskazuje pozycję słownika i ma własną wagę, bo waga zależy od produktu (łyżka mąki ≠ łyżka oleju). Zmiana nazwy w słowniku działa od razu we wszystkich produktach i przepisach; usunąć można tylko nieużywaną.
- **Recipe (przepis)**: nazwa, zdjęcie, czas przygotowania, czas łączny, **bazowa liczba porcji**, kroki (lista, z prostym formatowaniem), wskazówki, **co najmniej jedna grupa**, ocena.
- **RecipeGroup (grupa przepisów, decyzja 2026-11-30)**: słownik **etykiet**, np. „Śniadania”, „Obiady”, „Do 450 kcal”. Przepis ma co najmniej jedną grupę i może mieć kilka (tabela `RecipeGroupMember`), bo np. dzieli przedział kalorii z innymi przepisami. Grupy bez statusu i bez ustawianej kolejności (lista po nazwie). Zmiana nazwy działa od razu w web. Usunięcie grupy odpina ją od przepisów, ale tylko wtedy, gdy każdy przepis zachowa inną grupę.
  - **Rola w web:** web nie ma ogólnej listy przepisów (obecna jest tymczasowa). Ekran główny to menu dnia użytkownika z posiłkami; posiłek ma (konfigurowalną per użytkownik) grupę, a „Zmień przepis” pokazuje przepisy z tej grupy.
- **RecipeIngredient**: przepis × produkt, ilość w gramach dla bazowej liczby porcji i opcjonalnie miara domowa do wyświetlania (np. `2 x sztuka (320 g)`).
- **IngredientSubstitute (zamiennik)**: dla danego RecipeIngredient lista alternatywnych produktów z własną gramaturą (np. oliwa 10 g → olej rzepakowy 10 g; chleb żytni 60 g → chleb bezglutenowy 50 g). Zamiennik może mieć inną wagę niż oryginał i własną miarę domową. **Tylko do podglądu**: użytkownik go nie wybiera i nie wpływa on na makro przepisu. Gramatura zamiennika jest dobierana tak, żeby jego makro (głównie kcal) było zbliżone do oryginału. Admin wpisuje ją ręcznie i dostaje ostrzeżenie, gdy kcal zamiennika odbiega od oryginału o więcej niż próg tolerancji. Próg to ustawienie aplikacji (domyślnie 10%), które admin zmienia w panelu.
- **AppSettings (ustawienia aplikacji)**: wartości konfiguracyjne edytowane w panelu admina i trzymane w bazie jako klucz–wartość (`AppSetting`). Każde ustawienie ma wartość domyślną w kodzie (`DEFAULT_APP_SETTINGS` w domenie), więc brak wiersza = wartość domyślna, a nowe ustawienie nie wymaga migracji. Dziś: próg ostrzeżenia kcal produktów (domyślnie 15%); następne: próg kcal zamienników (domyślnie 10%).
- **DayPlan (plan dnia)**: użytkownik × data, liczba posiłków w dniu. Suma kcal porównywana z dziennym celem kcal.
- **MealSlot (posiłek)**: pozycja w dniu (Posiłek 1..N), **pora** (godzina, przedział od–do albo „dowolna pora dnia”), wybrany przepis, **liczba porcji**, **stan** (zaplanowany / zjedzony / pominięty). „Spożyte kcal” liczymy tylko z posiłków zjedzonych.
- **Dzienny cel kcal**: jedna wartość (MVP bez użytkowników), ustawiana w aplikacji. Miejsce przechowywania do ustalenia przy planowaniu.
- Referencja UX: `docs/reference/screens/08-day-plan.png` (decyzje zakresu z 2026-11-26: pasek tygodnia, cel kcal, Zjedzony/Pomiń, pora posiłku; lista zakupów po MVP; aktywność, nawodnienie i kroki poza zakresem).
- Dane użytkownika (później): ulubione przepisy, prywatna notatka do przepisu, ocena przepisu.

## Przeliczanie porcji

- Źródłem prawdy są gramy dla bazowej liczby porcji przepisu.
- Gramy po przeliczeniu: `gramy_bazowe × porcje / porcje_bazowe`.
- Miara domowa: `gramy / waga_miary`, zaokrąglona do czytelnej wartości (np. 0,5; 1; 1,5). Gramy w nawiasie pokazujemy zawsze.
- Makro posiłku liczymy z gramów każdego składnika: `wartość_na_100g × gramy / 100`, a potem sumujemy. Zamienniki nie wchodzą do sumy.
- Zamienniki przeliczamy tą samą regułą co składniki (gramy, miara domowa, makro dla danej ilości), żeby podgląd pokazywał ilości dla wybranej liczby porcji. Na ekranie przepisu makro składników i zamienników pokazujemy **na 100 g** (decyzja z 2026-11-27): porównanie zamiennika z oryginałem odbywa się na 100 g. Makro dla danej ilości jest w DTO (`AmountDto.nutrition`) i służy np. ostrzeżeniu w adminie.
- Na ekranie przepisu pokazujemy makro **na jedną porcję**.
- Zaokrąglamy dopiero przy wyświetlaniu, nigdy w trakcie obliczeń.

## Przepływ danych

- Odczyt: Server Component → `packages/db` → PostgreSQL. Obliczenia przez `packages/domain`.
- Zapis: formularz / komponent kliencki → Server Action → walidacja → `packages/db`.
- Route Handlers (`app/api/*`) tylko tam, gdzie potrzebny jest zwykły endpoint HTTP (np. upload zdjęć, dane dla service workera).
- Admin to osobna aplikacja i osobny kontener, więc da się go zabezpieczyć niezależnie od web.
  TODO: autoryzacja (użytkownicy i admin), strategia cache/offline w PWA.

## Wdrożenie

- Docker Compose na lokalnym serwerze, dostęp tylko po VPN (docs/decisions/002-docker-deployment.md).
- Dane Postgresa i zdjęcia trzymamy na wolumenach.
- Konfiguracja przez zmienne środowiskowe, wzór w `.env.example`.

## Integracje zewnętrzne

Brak (na razie). Zdjęcia przepisów: na start wolumen dyskowy, na który admin zapisuje, a web czyta (TODO: potwierdzić, czy wolumen współdzielony czy obiektowy storage, np. MinIO).

## Miejsca wrażliwe

- Logika przeliczeń porcji i makro: każda zmiana wymaga testów.
- Migracje bazy.
- Brak autoryzacji w adminie: bezpieczeństwo zapewnia wyłącznie VPN.
