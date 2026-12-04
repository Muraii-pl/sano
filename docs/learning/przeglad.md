# Przegląd: Sano jako całość

Obraz całej aplikacji: po co jest, kto z niej korzysta, z czego się składa i jak płynie żądanie. Szczegóły każdego obszaru są w plikach `konteksty/` i `przekrojowe/`, pojęcia w [słowniku](slownik.md).

## Problem i kontekst

Kto planuje posiłki pod konkretną liczbę kalorii, zwykle robi to w głowie albo w arkuszu:

- przepis jest na 2 porcje, a gotuje się na 3, więc trzeba przeliczyć każdy składnik;
- „2 łyżki oliwy” nic nie mówi o kaloriach, dopóki nie zamieni się ich na gramy;
- trzeba zsumować kcal i makro wszystkich posiłków dnia i porównać z celem;
- w domu jest kilka osób, każda je inaczej i ma inny cel.

Sano przejmuje te obliczenia. Użytkownik podejmuje decyzje (co zje, co już zjadł, a co pomija), aplikacja liczy.

**Inspiracja: Respo.** Zrzuty ekranów z Respo leżą w `docs/reference/screens/` i służą tylko jako referencja przepływu i układu ekranów (`docs/reference/README.md`, `CLAUDE.md`).

| Bierzemy z Respo                                                    | Świadomie nie bierzemy                                                                 |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Plan dnia jako ekran główny z paskiem tygodnia                      | Marki, grafik, zdjęć i treści przepisów (zakaz w `CLAUDE.md`)                          |
| Posiłki z porą: godzina, przedział albo „dowolna pora dnia”         | Losowania przepisów do nowego dnia (ADR 005: puste posiłki z „Wybierz przepis”)        |
| Przepis z licznikiem porcji, składniki w miarach domowych i gramach | Wyboru zamiennika przez użytkownika (zamienniki tylko do podglądu, lessons 2026-11-26) |
| Rozwijany podgląd zamienników składnika                             | Aktywności, nawodnienia i kroków (poza zakresem, `docs/architecture.md`)               |
| Akcje Zjedzony / Pomiń i cel kcal                                   | Wyglądu: własny theme „Zeszyt w kratkę” (ADR 003)                                      |

## Propozycja wartości

| Co użytkownik zyskuje                                             | Funkcja, która to daje                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Nie liczy gramatur ręcznie                                        | Licznik porcji na ekranie przepisu przelicza gramy, miary domowe i makro                                                               |
| Wie, ile odważyć, nawet gdy przepis podaje „łyżkę”                | Miara domowa zawsze z gramami w nawiasie, np. „2 x sztuka (320 g)”                                                                     |
| Widzi, czy mieści się w celu                                      | Podsumowanie dnia: spożyte kcal na tle celu, zaplanowane z komunikatem „zostało / osiąga cel / ponad cel”, makro spożyte i zaplanowane |
| Wie, co już zjadł, a co jeszcze przed nim                         | Przyciski Zjedzony / Pomiń z cofnięciem na karcie posiłku                                                                              |
| Gotuje dla kilku osób, a plan liczy tylko jego                    | Posiłek w planie to 1 porcja, liczba porcji do gotowania tylko na ekranie przepisu                                                     |
| Planuje cały tydzień, nie tylko dziś                              | Pasek tygodnia pon–nd z kcal pod każdym dniem, kalendarz z dowolną datą                                                                |
| Nie musi za każdym razem układać dnia od zera                     | Szablon posiłków profilu: nowy dzień powstaje z szablonu                                                                               |
| Wybiera szybko i trzyma się swoich założeń                        | Wybór przepisu tylko z grupy posiłku, z wyszukiwarką                                                                                   |
| Wie, czym zastąpić składnik, którego nie ma                       | Podgląd zamienników z gramaturą dobraną do podobnych kcal                                                                              |
| Kilka osób w domu, każda z własnym planem                         | Profile z osobnym celem kcal, szablonem i planami dni                                                                                  |
| Ufa liczbom                                                       | Katalog produktów z kontrolą spójności kcal i zamrożeniem opublikowanych produktów                                                     |
| Wie, jaką wersję aplikacji ma przed sobą i co się w niej zmieniło | Numer wersji na dole `/profil` (web) i w górnym pasku (admin), `CHANGELOG.md` po polsku (ADR 006)                                      |

Dla admina: makro i ostrzeżenia na żywo w formularzach przepisu i produktu (literówkę w kaloriach widać, zanim zapisze), cykl życia treści (szkic, publikacja, archiwum), słowniki zamiast wolnego tekstu, wyszukiwanie produktu po fragmencie nazwy. Dla właściciela serwera: wiadomo, która wersja każdej aplikacji jest wdrożona (etykieta obrazu Dockera) i co w niej zmieniono.

## Użytkownicy i role

| Aktor                 | Aplikacja | Jak się identyfikuje                                                                        | Co może                                                                                                                                                                                                                                               | Czego nie może                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | --------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Domownik (użytkownik) | web       | Bez logowania. Wybrany profil w ciasteczku `sano-profile` (`httpOnly`, `SameSite=Lax`, rok) | Zakładać i przełączać profile, zmieniać nazwę, cel kcal i szablon posiłków swojego profilu, wybierać dzień, wybierać przepis do posiłku, oznaczać posiłek jako zjedzony / pominięty i cofać to, oglądać przepisy z dowolną liczbą porcji (bez zapisu) | Zmieniać katalog, przepisy, grupy i ustawienia (brak tych operacji w `WebCore`); usunąć profilu (brak use case'u); wybrać przepisu spoza grupy posiłku; wybrać zamiennika; zobaczyć szkicu ani wybrać archiwalnego przepisu; przeglądać ogólnej listy przepisów; ustawić liczby porcji posiłku w planie; oznaczyć jako zjedzony posiłku w przyszłym dniu albo bez przepisu; zainstalować aplikacji jako ikony ani używać jej bez sieci (PWA planowane) |
| Admin                 | admin     | Brak logowania (MVP)                                                                        | CRUD produktów, miar, grup, przepisów, zmiany statusów, ustawienia                                                                                                                                                                                    | Zarządzać profilami i planami dni (brak tych operacji w `AdminCore`); edytować opublikowanego produktu; cofnąć statusu; usunąć niczego poza szkicem; usunąć grupy, która jest jedyną grupą przepisu albo jest w szablonie profilu; opublikować niepełnego przepisu; dodać zdjęcia potrawy (planowane)                                                                                                                                                  |
| Deweloper             | żadna     | Linia poleceń                                                                               | Wydawać wersje aplikacji ([wydania](przekrojowe/wydania.md))                                                                                                                                                                                          | Nie jest użytkownikiem aplikacji                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Osoba spoza VPN       | żadna     | Nie ma dostępu sieciowego (ADR 002)                                                         | Nic                                                                                                                                                                                                                                                   | Wszystko                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### Domownik: typowy dzień

Domownik z dostępem do VPN. Nie ma konta: zakłada profil w aplikacji i wybiera go z listy (ADR 005). Cele: zaplanować posiłki na dni tygodnia, zmieścić się w dziennym celu kcal, wiedzieć, ile gramów czego odważyć.

1. Otwiera aplikację na telefonie, widzi tydzień pon–nd z zaplanowanymi kcal pod każdym dniem i plan dzisiejszego dnia.
2. Wybiera dzień (z paska albo z kalendarza), przy pustym posiłku klika „Wybierz przepis” i dostaje listę przepisów tylko z grupy tego posiłku, z wyszukiwarką.
3. Widzi kcal i makro każdego posiłku (zawsze 1 porcja przepisu) i podsumowanie dnia: spożyte kcal na tle celu, zaplanowane kcal z komunikatem („Zostało … do celu”, „Plan osiąga cel.”, „Ponad cel o …”) i tabelę makro spożyte / zaplanowane.
4. Przy gotowaniu otwiera przepis i ustawia liczbę porcji, np. 3 dla całej rodziny: składniki w miarach domowych i gramach, zamienniki w podglądzie, kroki i wskazówki. To niczego nie zmienia w planie.
5. W ciągu dnia oznacza posiłki przyciskami Zjedzony albo Pomiń (drugi klik cofa). Zjedzony i pominięty posiłek zwija się do nagłówka z plakietką stanu.
6. Na ekranie Profil zmienia cel kcal albo szablon posiłków (nazwa, pora, grupa każdego posiłku).

Czego nie może: kolumna „Czego nie może” w tabeli wyżej, uzasadnienia w regułach [planowania](konteksty/planowanie.md#reguły).

### Administrator treści: typowy dzień

Osoba, która wprowadza i utrzymuje bazę przepisów. Pracuje przy biurku, w osobnej aplikacji (`apps/admin/CLAUDE.md`). Cele: dodać produkty z wartościami odżywczymi, zbudować z nich przepisy z zamiennikami, przypisać przepisy do grup, opublikować je dla użytkowników.

1. Dodaje produkt (makro na 100 g, miary domowe z wagą), dostaje ostrzeżenie pod polami już w trakcie pisania, jeśli kcal nie zgadzają się z makro, i publikuje go.
2. Tworzy przepis jako szkic: nazwa, grupy, czasy, porcje bazowe, składniki z gramaturą i miarą (produkt wyszukuje po fragmencie nazwy), zamienniki, kroki, wskazówki. Makro na porcję i ostrzeżenia o kcal zamienników widzi na żywo.
3. Publikuje przepis, gdy jest kompletny. Poprawia opublikowane przepisy, archiwizuje nieaktualne.
4. Zarządza słownikami grup i miar oraz progami ostrzeżeń w Ustawieniach.

Czego nie może: kolumna „Czego nie może” w tabeli wyżej, uzasadnienia w regułach [katalogu](konteksty/katalog.md#reguły) i [przepisów](konteksty/przepisy.md#reguły).

### Konsekwencje braku logowania

- Każdy w VPN może przełączyć się na cudzy profil i zmienić jego plan (ADR 005, „Konsekwencje”). Akcje web sprawdzają tylko, czy profil w formularzu zgadza się z ciasteczkiem (`apps/web/src/features/day-plan/actions.ts`, funkcja `planContext`), żeby druga karta przeglądarki nie zapisała zmian do innego profilu. To ochrona przed pomyłką, a nie zabezpieczenie.
- Server Actions to publiczne endpointy `POST`. Dlatego reguły (np. „tylko przepis z grupy posiłku”) są w domenie, a nie tylko w UI (`tasks/lessons.md`, sekcja UI).

## Mapa systemu

```mermaid
flowchart LR
  U[Domownik<br/>telefon] -->|HTTP, VPN| WEB[apps/web<br/>Next.js :7410]
  A[Admin<br/>komputer] -->|HTTP, VPN| ADM[apps/admin<br/>Next.js :7411]
  WEB -->|getWebCore| CORE[packages/core<br/>use case'y + repozytoria]
  ADM -->|getAdminCore| CORE
  ADM -.->|"@sano/core/preview<br/>(w przeglądarce)"| DOM
  CORE --> DOM[packages/domain<br/>encje, reguły, przeliczenia]
  CORE -->|Prisma 7, adapter pg| DB[(PostgreSQL 18)]
```

- Są dwie aplikacje Next.js 16, każda w osobnym procesie i kontenerze. Nie ma osobnego serwisu API (ADR 001). Backend (`packages/core`) jest biblioteką, którą każda aplikacja uruchamia u siebie, w swoim procesie.
- Web rozmawia z backendem tylko przez `getWebCore()` (`packages/core/src/composition/web.ts`), a admin tylko przez `getAdminCore()` (`packages/core/src/composition/admin.ts`). Fasady dzielą jeden zestaw repozytoriów Prisma (`packages/core/src/composition/repositories.ts`, funkcja `sharedRepositories`).
- Fasada web ma 12 operacji: `recipes` (lista, szczegóły), `recipeGroups` (lista), `profiles` (lista, odczyt, utworzenie, zmiana) i `day` (`resolve`, `get`, `week`, `chooseRecipe`, `changeState`). Zapis tylko w profilach i planie dnia (ADR 005). Fasada admina ma 24 operacje w modułach `catalog` (produkty, miary), `recipes`, `recipeGroups` i `settings` (ADR 004).
- Reguły biznesowe i przeliczenia są w `packages/domain`, który nie zna bazy ani frameworka. Do bazy schodzi tylko `packages/core/src/infrastructure/prisma/*`.
- Kod domeny w przeglądarce działa tylko w adminie, w podglądzie na żywo w formularzu przepisu (makro na porcję, ostrzeżenie zamiennika) i w formularzu produktu (ostrzeżenie kcal), przez wejście `@sano/core/preview` (`packages/core/src/preview.ts`).
- Każda aplikacja ma własną wersję SemVer i `CHANGELOG.md`. Wersjonowane są tylko aplikacje, nie pakiety ([wydania](przekrojowe/wydania.md)).

## Mapa ekranów

### Web (`apps/web`, port 7410, mobile-first)

Dolny pasek zakładek: „Dzień” (`/`, także `/posilek/*` i `/przepisy/*`) i „Profil” (`/profil*`), `apps/web/src/features/navigation/tab-bar.tsx`.

| Trasa                     | Ekran                        | Co pokazuje                                                                                                                                                                                                                                                                                                            | Akcje                                                                                                                                                                    | Dokąd prowadzi                                                                     | Opis                                      |
| ------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------- |
| `/` bez profilu           | Wybór profilu                | „Kto planuje posiłki?”, lista profili po nazwie albo „Nie ma jeszcze profili…”                                                                                                                                                                                                                                         | Klik w profil (`selectProfileAction`), „Nowy profil”                                                                                                                     | `/` z planem, `/profil/nowy`                                                       | [UC-W1](konteksty/planowanie.md)          |
| `/` z profilem            | Plan dnia z tygodniem        | Tytuł „Dziś” albo „Środa, 9 grudnia”, pasek pon–nd z kcal dni, kalendarz, podsumowanie dnia (spożyte na tle celu, zaplanowane z komunikatem, tabela makro spożyte / zaplanowane), karty posiłków: nazwa z plakietką stanu, pora, przepis z kcal 1 porcji, makro; zjedzony i pominięty zwinięty, pominięty przekreślony | ← / → tydzień, „Dziś”, wybór dnia z paska lub kalendarza (`selectDayAction`), w jednej linii: „Wybierz przepis” / „Zmień”, „Pomiń”, „Zjedzony” (`changeMealStateAction`) | `/posilek/N`, `/przepisy/<id>?porcje=1`                                            | [UC-W5, W6, W10](konteksty/planowanie.md) |
| `/posilek/[n]?szukaj=`    | Wybór przepisu dla posiłku N | Nagłówek „Wybierz przepis” / „Zmień przepis” + „Śniadanie · 7:00–9:00”, wyszukiwarka, opublikowane przepisy tylko z grupy posiłku z makro na porcję, znacznik bieżącego                                                                                                                                                | „Szukaj” (GET), „Wybierz” (`chooseRecipeAction`), „Zobacz przepis”                                                                                                       | `/` po wyborze, `/przepisy/<id>`. Zły numer posiłku → not-found; bez profilu → `/` | [UC-W7](konteksty/planowanie.md)          |
| `/profil`                 | Profil                       | Formularz: nazwa, dzienny cel kcal, szablon posiłków (nazwa, pora i grupa jako `Select` `size="lg"`), sekcja „Inny domownik?” oraz na samym dole wersja aplikacji („Sano v0.1.0”)                                                                                                                                      | Zapis (`updateProfileAction`), ↑ / ↓ / Usuń / Dodaj posiłek (w kliencie), „Zmień profil” (`forgetProfileAction`)                                                         | `/` po „Zmień profil”                                                              | [UC-W3, W4](konteksty/planowanie.md)      |
| `/profil/nowy`            | Nowy profil                  | Ten sam formularz, pusty (domyślny szablon 3 posiłków)                                                                                                                                                                                                                                                                 | Zapis (`createProfileAction`)                                                                                                                                            | `/` po zapisie (profil od razu wybrany)                                            | [UC-W2](konteksty/planowanie.md)          |
| `/przepisy/[id]?porcje=N` | Szczegóły przepisu           | Nazwa i grupy, czasy, makro na 1 porcję, licznik porcji z „Zalecana liczba porcji: N” (gdy bazowo > 1), składniki „2 x sztuka (320 g)” z makro na 100 g, zamienniki w `<details>`, kroki, wskazówki                                                                                                                    | − / + porcje (zwykłe linki do `?porcje=N`)                                                                                                                               | `/` („Plan dnia”). Szkic albo złe id → not-found                                   | [UC-W9](konteksty/przepisy.md)            |

### Admin (`apps/admin`, port 7411, desktop-first)

Menu: Przepisy, Grupy, Produkty, Miary, Ustawienia (`apps/admin/src/features/navigation/admin-nav.tsx`). W górnym pasku na każdym ekranie obok „Sano, panel admina” jest wersja („v0.1.0”, `apps/admin/src/app/layout.tsx`).

| Trasa                                 | Ekran                       | Co pokazuje                                                                                                                                                       | Akcje                                                                                                        | Dokąd prowadzi                                                 | Opis                                |
| ------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ----------------------------------- |
| `/?szukaj=&status=&grupa=&usunieto=`  | Przepisy                    | Tabela: nazwa, status, grupy, czas, makro na porcję, liczba składników, znacznik archiwalnego produktu                                                            | Filtry (GET, listy `Select`, wysyłka „Filtruj”), „Dodaj przepis”                                             | `/przepisy/nowy`, `/przepisy/<id>`                             | [UC-A7](konteksty/przepisy.md)      |
| `/przepisy/nowy`                      | Nowy przepis                | Formularz: nazwa, grupy, czasy, porcje bazowe, edytor składników z zamiennikami (produkt w `Combobox`, miara w `Select`), kroki, wskazówki, podgląd makro na żywo | Zapis (`createRecipeAction`)                                                                                 | `/przepisy/<id>?dodano=1`                                      | [UC-A8](konteksty/przepisy.md)      |
| `/przepisy/[id]?dodano=`              | Edycja przepisu             | Formularz (gdy `can.edit`) albo podgląd, braki do publikacji, przyciski statusu                                                                                   | Zapis (`updateRecipeAction`), Opublikuj… / Archiwizuj… / Usuń szkic… (`changeRecipeStatusAction`, pole `op`) | `/?usunieto=1` po usunięciu                                    | [UC-A9, A10](konteksty/przepisy.md) |
| `/produkty?szukaj=&status=&usunieto=` | Produkty                    | Tabela: nazwa, status, makro na 100 g, miary, liczba przepisów                                                                                                    | Filtry (GET, lista `Select`, wysyłka „Filtruj”), „Dodaj produkt”                                             | `/produkty/nowy`, `/produkty/<id>`                             | [UC-A1](konteksty/katalog.md)       |
| `/produkty/nowy`                      | Nowy produkt                | Formularz: nazwa, kalorie, białko, tłuszcze i węglowodany na 100 g (z ostrzeżeniem kcal na żywo), miary ze słownika z wagą                                        | Zapis (`createProductAction`)                                                                                | `/produkty/<id>?dodano=1`                                      | [UC-A2](konteksty/katalog.md)       |
| `/produkty/[id]?dodano=`              | Produkt                     | Formularz (tylko szkic) z ostrzeżeniem kcal na żywo albo odczyt z ostrzeżeniem z zapisanych wartości, przepisy używające produktu, przyciski statusu              | Zapis (`updateProductAction`), Opublikuj / Archiwizuj / Usuń (`changeProductStatusAction`)                   | `/produkty?usunieto=1` po usunięciu                            | [UC-A3, A4](konteksty/katalog.md)   |
| `/grupy`                              | Grupy przepisów             | Lista grup z liczbą przepisów                                                                                                                                     | Dodaj, zmień nazwę, usuń                                                                                     | ta sama strona                                                 | [UC-A6](konteksty/przepisy.md)      |
| `/miary`                              | Miary                       | Słownik miar z liczbą produktów                                                                                                                                   | Dodaj, zmień nazwę, usuń                                                                                     | ta sama strona                                                 | [UC-A5](konteksty/katalog.md)       |
| `/ustawienia`                         | Ustawienia                  | Progi ostrzeżeń kcal produktu i zamiennika (%)                                                                                                                    | Zapis (`updateSettingsAction`)                                                                               | ta sama strona                                                 | [UC-A11](konteksty/ustawienia.md)   |
| `/komponenty`                         | Komponenty (strona robocza) | Podgląd `Select`, `MultiSelect` i `Combobox` w różnych przypadkach. Bez danych z bazy                                                                             | Wybór wartości, wysłanie przykładowego formularza (pokazuje zawartość FormData), reset                       | brak; strona nie jest podlinkowana w menu, wchodzi się adresem | [UC-A12](przekrojowe/interfejs.md)  |

Przypadki użycia: 10 w web (UC-W1…W10, z czego UC-W8 opisuje usuniętą funkcję), 12 w adminie (UC-A1…A12) i 1 proces deweloperski (UC-D1, wydanie wersji). Pokrywają wszystkie 12 operacji fasady web i 24 operacje fasady admina.

## Model danych

```mermaid
erDiagram
  Product ||--o{ HouseholdMeasure : "ma miary"
  MeasureUnit ||--o{ HouseholdMeasure : "nazwa ze słownika"
  Recipe ||--o{ RecipeGroupMember : ""
  RecipeGroup ||--o{ RecipeGroupMember : ""
  Recipe ||--o{ RecipeIngredient : "składniki"
  Product ||--o{ RecipeIngredient : ""
  HouseholdMeasure |o--o{ RecipeIngredient : "miara do wyświetlania"
  RecipeIngredient ||--o{ IngredientSubstitute : "zamienniki"
  Product ||--o{ IngredientSubstitute : ""
  Profile ||--o{ ProfileMeal : "szablon"
  RecipeGroup ||--o{ ProfileMeal : "grupa posiłku"
  Profile ||--o{ DayPlan : "dni"
  DayPlan ||--o{ MealSlot : "posiłki"
  Recipe |o--o{ MealSlot : "wybrany przepis"
  RecipeGroup |o--o{ MealSlot : "kopia grupy"
  Product {
    uuid id
    string name UK
    enum status
    float kcalPer100g
  }
  Recipe {
    uuid id
    enum status
    int baseServings
    datetime updatedAt "wersja"
  }
  DayPlan {
    uuid id
    date date "UK z profileId"
    datetime updatedAt "wersja"
  }
  MealSlot {
    int position
    enum state "PLANNED / EATEN / SKIPPED"
  }
  AppSetting {
    string key PK
    string value
  }
```

Agregaty (granice spójności) i ich zapis:

| Agregat (domena) | Tabele                                                                    | Zapis                                                                                                                                         | Kontekst                              |
| ---------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `Product`        | `Product`, `HouseholdMeasure`                                             | Transakcja. Miary po id (`upsert`), bo przepisy wskazują `measureId`                                                                          | [katalog](konteksty/katalog.md)       |
| `MeasureUnit`    | `MeasureUnit`                                                             | Pojedyncze wiersze                                                                                                                            | [katalog](konteksty/katalog.md)       |
| `RecipeGroup`    | `RecipeGroup`                                                             | Pojedyncze wiersze. Usunięcie w transakcji z `FOR UPDATE`                                                                                     | [przepisy](konteksty/przepisy.md)     |
| `Recipe`         | `Recipe`, `RecipeGroupMember`, `RecipeIngredient`, `IngredientSubstitute` | Transakcja, dzieci zastępowane w całości                                                                                                      | [przepisy](konteksty/przepisy.md)     |
| `Profile`        | `Profile`, `ProfileMeal`                                                  | Szablon zastępowany w całości, wersja = `updatedAt`                                                                                           | [planowanie](konteksty/planowanie.md) |
| `DayPlan`        | `DayPlan`, `MealSlot`                                                     | Utworzenie albo aktualizacja posiłków po id z kontrolą wersji. Zapisywane pola posiłku: `recipeId`, `state` (bez porcji, posiłek to 1 porcja) | [planowanie](konteksty/planowanie.md) |
| `AppSettings`    | `AppSetting` (klucz–wartość)                                              | Upsert kluczy w transakcji. Brak wiersza = wartość domyślna z kodu, więc nowe ustawienie nie wymaga migracji                                  | [ustawienia](konteksty/ustawienia.md) |

Ważne decyzje w schemacie (`packages/db/prisma/schema.prisma`):

- `RecipeIngredient.productId` i `IngredientSubstitute.productId`: `onDelete: Restrict`. Produktu użytego w przepisie nie da się usunąć.
- `MealSlot.recipeId` i `MealSlot.groupId`: `SetNull`. Zapisany dzień nie blokuje słownika.
- `ProfileMeal.groupId`: `Restrict`. Szablon blokuje usunięcie grupy.
- `MealSlot` nie ma kolumny porcji: usunęła ją migracja `20261202120000_drop_meal_slot_servings`. Zapisane wcześniej dni z porcjami > 1 liczą się od tej migracji jako 1 porcja, także w „spożyte” (ADR 005, „Konsekwencje”: przed `migrate deploy` z prawdziwymi danymi `pg_dump`).
- `DayPlan @@unique([profileId, date])`. Drugi `create` tego samego dnia daje `P2002`, który zamienia się w `ConflictError` i jedno ponowienie w `changeDay`.
- `Recipe.imageUrl` istnieje, ale nic go nie ustawia: upload zdjęcia jest planowany (`tasks/todo.md`).

## Przepływ żądania od kliknięcia do bazy

Przykład: wybór przepisu „Bulgur z indykiem i cukinią” do posiłku 2 („Obiad”) w dniu, który nie był jeszcze zapisany.

```mermaid
sequenceDiagram
  autonumber
  participant B as ChooseRecipeButton (klient)
  participant SA as chooseRecipeAction (serwer)
  participant F as getWebCore().day.chooseRecipe
  participant UC as ChooseMealRecipe + changeDay
  participant D as DayPlan (domena)
  participant R as Prisma repozytoria
  participant DB as PostgreSQL
  B->>SA: POST FormData (profileId, date, profileVersion, recipeId), position=2
  SA->>SA: planContext: profileId == ciasteczko sano-profile?
  SA->>F: execute({...context, position, recipeId})
  F->>UC: zod chooseMealRecipeInput.parse
  UC->>R: recipes.findById(recipeId)
  R->>DB: SELECT Recipe + grupy + składniki
  UC->>R: profiles.findById(profileId)
  UC->>R: dayPlans.findByProfileAndDate
  R-->>UC: null (dzień niezapisany)
  UC->>D: DayPlan.fromTemplate(profile, date)
  UC->>UC: profile.version == profileVersion?
  UC->>D: plan.chooseRecipe(2, recipe)
  D-->>UC: nowy DayPlan (opublikowany? grupa posiłku?)
  UC->>R: dayPlans.save(plan)
  R->>DB: INSERT DayPlan + MealSlot[] (unikalność profileId+date)
  alt P2002 (druga karta zapisała dzień)
    R-->>UC: ConflictError
    UC->>R: ponowienie raz: odczyt zapisanego dnia, updateMany po updatedAt, update MealSlot
  end
  SA-->>B: redirect("/")
  B->>SA: GET / (Server Component: day.week + day.get)
```

Kroki słownie:

1. `ChooseRecipeButton` (`apps/web/src/features/recipe-choice/choose-recipe-button.tsx`) to formularz z `useActionState`. Ukryte pola z `PlanContextFields` niosą to, co było na ekranie.
2. `chooseRecipeAction` (`apps/web/src/features/day-plan/actions.ts`) porównuje profil z ciasteczkiem i woła fasadę. Nie ma tu żadnej logiki biznesowej.
3. `ChooseMealRecipe.execute` (`packages/core/src/application/meal-planning/day-plan.ts`) waliduje wejście przez zod i ładuje przepis. `changeDay` ładuje profil i dzień (zapisany albo z szablonu), sprawdza wersję szablonu, wywołuje funkcję zmiany i zapisuje.
4. `DayPlan.chooseRecipe` (`packages/domain/src/meal-planning/day-plan.ts`) sprawdza `recipe.isListedInApp()` i przynależność do grupy. `withMeal` składa nowy obiekt przez `DayPlan.create`, więc niezmienniki są sprawdzane ponownie.
5. `PrismaDayPlanRepository.save` (`packages/core/src/infrastructure/prisma/prisma-day-plan-repository.ts`): dla niezapisanego planu `create` z posiłkami, dla zapisanego transakcja z `updateMany where updatedAt = version`, a potem `mealSlot.update` po id.
6. `redirect("/")` jest poza `try`, bo rzuca wyjątek sterujący. Strona główna renderuje się od nowa i czyta świeże dane (`connection()` w `loadCurrentProfile`).

## Błędy i walidacja

Walidacja ma trzy warstwy:

- zod w use case'ie sprawdza kształt i zakres pojedynczych pól, żeby błąd trafił do konkretnego pola;
- domena (`invariant` → `DomainError`) sprawdza niezmienniki agregatu i jest ostatnią linią obrony;
- reguły zależne od bazy sprawdza use case przez repozytorium (unikalność nazw, istnienie grup) albo funkcja domeny z danymi z katalogu (`checkRecipeProducts`).

Niektóre reguły są celowo powtórzone w zod i w domenie (komentarze w `recipe-input.ts`, `product-input.ts`, `profile-input.ts`). Formularze mają `noValidate`, więc komunikaty przychodzą z serwera; wyjątkiem jest pole wymagane list wyboru ([interfejs](przekrojowe/interfejs.md)). Tabele walidacji z komunikatami są w plikach kontekstów.

Błędy trafiają do UI przez `toFormError` (`apps/*/src/features/forms/action-result.ts`):

| Błąd              | Kiedy                                                                   | Co widzi użytkownik                                                                        |
| ----------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `ZodError`        | Złe wejście                                                             | Błędy przy polach po ścieżce (`meals.2.timeTo`), nad formularzem „Popraw zaznaczone pola.” |
| `ValidationError` | Reguła domeny przypisana do pól, np. produkt zarchiwizowany w wierszu 3 | Błędy przy polach i nad formularzem                                                        |
| `ConflictError`   | Zajęta nazwa, równoległy zapis                                          | Komunikat przy polu `field` albo nad formularzem                                           |
| `DomainError`     | Złamana reguła domeny                                                   | Komunikat nad formularzem                                                                  |
| `NotFoundError`   | Brak obiektu                                                            | Strona not-found                                                                           |
| każdy inny        | Awaria, nie zła dana                                                    | Error boundary                                                                             |

### Współbieżność

Optymistyczna kontrola wersji. Agregat ma `version` (z `updatedAt`), a repozytorium robi `updateMany where { id, updatedAt: version }` i przy `count === 0` rzuca `ConflictError` z prośbą o odświeżenie (`prisma-recipe-repository.ts`, `prisma-day-plan-repository.ts`, `prisma-profile-repository.ts`). Produkt i zmiany statusu sprawdzają status, żeby równoległy zapis nie cofnął publikacji. Komunikat ma postać „… zmienił się w międzyczasie … Odśwież stronę.”. Plan dnia ponawia konflikt raz, bo jego zmiany są bezwzględne ([planowanie](konteksty/planowanie.md)).

## Wdrożenie

- **Gdzie działa:** na własnym serwerze w sieci domowej, wszystko w kontenerach (baza, aplikacja użytkownika, panel admina). Bez chmury (ADR 002). Szczegóły kontenerów w [wymaganiach niefunkcjonalnych](#wymagania-niefunkcjonalne).
- **Kto ma dostęp:** tylko osoby podłączone do VPN. Kto ma VPN, ma też panel admina (ADR 002). Aplikacja użytkownika i panel admina to osobne adresy (porty 7410 i 7411).
- **Wersje:** całość uruchamia `pnpm docker:up`, który wpisuje wersje aplikacji do etykiet obrazów ([wydania](przekrojowe/wydania.md)).
- **Koszty:** brak opłat za hosting. Koszt to sprzęt i utrzymanie po stronie właściciela. Brak integracji zewnętrznych (`docs/architecture.md`).
- **Ryzyka:**
  - brak logowania jest akceptowalny tylko dzięki VPN;
  - backup bazy: ustalony codzienny zrzut na osobny dysk, jeszcze niewdrożony (ADR 002);
  - zmiany modelu danych mogą przeliczać historię (usunięcie porcji z planu przeliczyło zapisane dni), dlatego przed migracją na serwerze z prawdziwymi planami trzeba zrobić kopię bazy (ADR 005);
  - instalacja jako aplikacja na telefonie (PWA) wymaga HTTPS, którego jeszcze nie ma (ADR 002);
  - dane trwałe to dziś tylko baza (jeden wolumen). Miejsce na zdjęcia przepisów dojdzie razem z uploadem (planowane).
- **Konsekwencja:** wyjście poza dom (np. dla klientów) wymaga najpierw logowania, HTTPS i backupów.

## Wymagania niefunkcjonalne

| Wymaganie                                   | Jak zrealizowane w kodzie                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile-first                                | Web: kolumna `max-w-md`, dolny pasek zakładek, cele dotyku ≥ 44 px. Admin: desktop-first, gęstszy. Szczegóły w [interfejsie](przekrojowe/interfejs.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| PWA i offline                               | (planowane) Brak manifestu i service workera (`apps/web/public` jest pusty). ADR 002 wymaga HTTPS przez reverse proxy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Działanie bez JS                            | Licznik porcji przepisu to linki, wyszukiwarki to formularze GET (`next/form`), wybór dnia i stany posiłku to `<form action>` (przycisk wysyła `name="state"` z wartością docelową), zamienniki to natywny `<details>`. Listy wyboru wymagają JS do rozwinięcia                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Dostęp do bazy tylko na serwerze            | `@sano/core`, `/web` i `/admin` mają `import "server-only"`. W kliencie dostępne są tylko `@sano/core/format` i `@sano/core/preview`. Aplikacje nie importują `@sano/db` (ESLint)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Cache Components, Suspense i `connection()` | `cacheComponents: true` w `apps/*/next.config.ts`. Komponenty czytające bazę są w `<Suspense>` ze szkieletem (`role="status"`, „Wczytywanie…”) i wołają `await connection()` bezpośrednio albo przez `loadCurrentProfile` / `loadRecipe`. Dzięki temu `next build` nie łączy się z bazą, a repozytoria są leniwe (`sharedRepositories`). `params` i `searchParams` są czytane wewnątrz Suspense                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Wdrożenie (kontenery)                       | `docker-compose.yml`: `postgres:18-alpine` (port tylko `127.0.0.1:7432`), jednorazowy `migrate` (`prisma migrate deploy`), `web` (7410) i `admin` (7411) startują po `service_completed_successfully`. Jeden `Dockerfile` z argumentem `APP`. `APP_TIME_ZONE` domyślnie `Europe/Warsaw`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Bezpieczeństwo                              | Tylko VPN (ADR 002). Ciasteczka `httpOnly`, `SameSite=Lax`, bez `secure` (HTTP w VPN). Reguły w domenie, bo Server Actions to publiczne endpointy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Współbieżność                               | Optymistyczna kontrola wersji (`updatedAt`) albo statusu w repozytoriach. Jedno automatyczne ponowienie dla zmian bezwzględnych w planie dnia                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Strefa czasu                                | „Dziś” z portu `Clock` (`zonedClock`, `packages/core/src/application/meal-planning/clock.ts`), a nie z `new Date()` w use case'ach                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Granice modułów                             | ESLint w aplikacjach (`no-restricted-imports`, `no-restricted-syntax` dla `import()`): web blokuje `@sano/core/admin`, `@sano/db` i ścieżki `packages/(core\|db)/`, admin ma lustrzaną regułę dla `@sano/core/web`. Pole `exports` w pakiecie core blokuje podścieżki, typy fasad (`WebCore` nie ma operacji admina). Wewnątrz pakietów `pnpm lint` (`packages/domain`, `packages/core`) uruchamia Sheriff z jednego `sheriff.config.ts` w korzeniu repo (ADR 007). Konteksty domeny: shared ← catalog ← recipes ← meal-planning, settings tylko shared; ten sam porządek w kontekstach use case'ów core. Warstwy core: `application` nie sięga do `infrastructure`, `infrastructure` widzi tylko wspólne pliki `application/`, `presentation` nic z core, wejścia pakietu (`web.ts`, `admin.ts` itd.) nie idą do `infrastructure`. Importów `@sano/*` Sheriff nie rozwiązuje, więc pilnuje ich `no-restricted-imports`: domena bez `@sano/*`, Prisma, Next i React; core bez `@sano/core*`, `next` i `react`, `@sano/db` tylko w `infrastructure` i `composition`, w `application` z `presentation` tylko `presentation/format`, bez `server-only` i `node:*` w `presentation/`, `format.ts` i `preview.ts`. Dynamiczny `import()` jest zakazany (`no-restricted-syntax`). Poza lintem zostają moduły wewnątrz aplikacji (`features/*`) |
| Dev z innego hosta                          | `scripts/dev-origins.ts#devOrigins` daje `allowedDevOrigins` obu aplikacjom: `127.0.0.1`, adresy IPv4 interfejsów, nazwę hosta (też `.local`) i nazwę MagicDNS z Tailscale (`tailscale status --json`, limit 1 s). Bez tego `next dev` 16 blokuje zasoby deweloperskie dla hostów innych niż `localhost` i komponenty klienckie się nie hydratują. W produkcji lista pusta                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Testy                                       | Brak testów automatycznych w MVP (ADR 001, `docs/conventions.md`). Weryfikacja skryptami `.mts` w scratchpadzie i przez Playwright. Po MVP: Vitest, zaczynając od `packages/domain`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Wersjonowanie                               | Osobna wersja na aplikację, widoczna w UI i w etykiecie obrazu ([wydania](przekrojowe/wydania.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Dostępność, komponenty klienckie            | [interfejs](przekrojowe/interfejs.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
