# Sano: opis funkcjonalny

Stan na: 2026-12-04 (commit 8c30b83). Tagi `@sano/web@0.1.0` i `@sano/admin@0.1.0` istnieją (`git tag`).

Dokument opisuje, co aplikacja robi i jak się zachowuje, na podstawie działającego kodu. Rzeczy, których w kodzie jeszcze nie ma, są oznaczone „(planowane)”. Kontekst biznesowy („po co”) jest w `docs/learning/opis-biznesowy.md`.

Spis treści:

1. Mapa systemu
2. Aktorzy i uprawnienia
3. Mapa ekranów
4. Przypadki użycia
5. Cykle życia (maszyny stanów)
6. Przeliczanie porcji i makro
7. Walidacje i reguły
8. Model danych
9. Przepływ żądania od kliknięcia do bazy
10. Wymagania niefunkcjonalne
11. Pytania techniczne z odpowiedziami
12. Ćwiczenia do nauki
13. Rozbieżności i otwarte pytania
14. Co się zmieniło od ostatniej wersji

---

## 1. Mapa systemu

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
- Reguły biznesowe i przeliczenia są w `packages/domain`, który nie zna bazy ani frameworka. Do bazy schodzi tylko `packages/core/src/infrastructure/prisma/*`.
- Każda aplikacja ma własną wersję SemVer (`apps/*/package.json`), wpisywaną do kodu przy buildzie (`env.APP_VERSION`), oraz własny `CHANGELOG.md`. Wersjonowane są tylko aplikacje, nie pakiety (ADR 006, UC-D1).
- Jedyny kod domeny wykonywany w przeglądarce to podgląd na żywo w formularzu przepisu w adminie, przez wejście `@sano/core/preview` (`packages/core/src/preview.ts`).

## 2. Aktorzy i uprawnienia

| Aktor                 | Aplikacja | Jak się identyfikuje                                                                        | Co może                                                                                                                                                                                                                                               | Czego nie może                                                                                                            |
| --------------------- | --------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Domownik (użytkownik) | web       | Bez logowania. Wybrany profil w ciasteczku `sano-profile` (`httpOnly`, `SameSite=Lax`, rok) | Zakładać i przełączać profile, zmieniać nazwę, cel kcal i szablon posiłków swojego profilu, wybierać dzień, wybierać przepis do posiłku, oznaczać posiłek jako zjedzony / pominięty i cofać to, oglądać przepisy z dowolną liczbą porcji (bez zapisu) | Zmieniać katalog, przepisy, grupy i ustawienia (tych operacji nie ma w typie `WebCore`). Usuwać profili (brak use case'u) |
| Admin                 | admin     | Brak logowania (MVP)                                                                        | CRUD produktów, miar, grup, przepisów, zmiany statusów, ustawienia                                                                                                                                                                                    | Zarządzać profilami i planami dni (brak tych operacji w `AdminCore`)                                                      |
| Osoba spoza VPN       | żadna     | Nie ma dostępu sieciowego (ADR 002)                                                         | Nic                                                                                                                                                                                                                                                   | Wszystko                                                                                                                  |

Poza aktorami z tabeli jest jeszcze **deweloper** (autor repo): nie jest użytkownikiem aplikacji, tylko wydaje jej wersje z linii poleceń (UC-D1). Wersję widzą wszyscy aktorzy, bez żadnych uprawnień (tylko odczyt).

Ważne konsekwencje:

- Każdy w VPN może przełączyć się na cudzy profil i zmienić jego plan (ADR 005, „Konsekwencje”). Akcje web sprawdzają tylko, czy profil w formularzu zgadza się z ciasteczkiem (`apps/web/src/features/day-plan/actions.ts`, funkcja `planContext`), żeby druga karta przeglądarki nie zapisała zmian do innego profilu. To ochrona przed pomyłką, a nie zabezpieczenie.
- Server Actions to publiczne endpointy `POST`. Dlatego reguły (np. „tylko przepis z grupy posiłku”) są w domenie, a nie tylko w UI (`tasks/lessons.md`, sekcja UI).
- Granicę fasad pilnuje ESLint: `apps/web/eslint.config.mjs` blokuje import `@sano/core/admin`, `@sano/db`, ścieżki `packages/(core|db)/` i dynamiczne `import()`. Admin ma lustrzaną regułę dla `@sano/core/web`. Dodatkowo podścieżki blokuje pole `exports` w `package.json` pakietu core (ADR 004).

## 3. Mapa ekranów

### Web (`apps/web`, port 7410, mobile-first)

Dolny pasek zakładek: „Dzień” (`/`, także `/posilek/*` i `/przepisy/*`) i „Profil” (`/profil*`), `apps/web/src/features/navigation/tab-bar.tsx`.

| Trasa                     | Ekran                        | Co pokazuje                                                                                                                                                                                                                                                                                                                                                                                    | Akcje                                                                                                                                                                    | Dokąd prowadzi                                                                     |
| ------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `/` bez profilu           | Wybór profilu                | „Kto planuje posiłki?”, lista profili po nazwie albo „Nie ma jeszcze profili…”                                                                                                                                                                                                                                                                                                                 | Klik w profil (`selectProfileAction`), „Nowy profil”                                                                                                                     | `/` z planem, `/profil/nowy`                                                       |
| `/` z profilem            | Plan dnia z tygodniem        | Tytuł „Dziś” albo „Środa, 9 grudnia”, pasek pon–nd z kcal dni (strzałki tygodnia jako ikony SVG), kalendarz, podsumowanie dnia (spożyte na tle celu, zaplanowane z komunikatem, tabela makro spożyte / zaplanowane), karty posiłków: nazwa z plakietką stanu, pora, przepis z kcal 1 porcji, makro (`MacroFacts`); zjedzony i pominięty zwinięty (makro w `<details>`), pominięty przekreślony | ← / → tydzień, „Dziś”, wybór dnia z paska lub kalendarza (`selectDayAction`), w jednej linii: „Wybierz przepis” / „Zmień”, „Pomiń”, „Zjedzony” (`changeMealStateAction`) | `/posilek/N`, `/przepisy/<id>?porcje=1`                                            |
| `/posilek/[n]?szukaj=`    | Wybór przepisu dla posiłku N | Nagłówek „Wybierz przepis” / „Zmień przepis” + „Śniadanie · 7:00–9:00”, wyszukiwarka, opublikowane przepisy tylko z grupy posiłku z makro na porcję, znacznik bieżącego                                                                                                                                                                                                                        | „Szukaj” (GET), „Wybierz” (`chooseRecipeAction`), „Zobacz przepis”                                                                                                       | `/` po wyborze, `/przepisy/<id>`. Zły numer posiłku → not-found; bez profilu → `/` |
| `/profil`                 | Profil                       | Formularz: nazwa, dzienny cel kcal, szablon posiłków (nazwa, pora i grupa jako `Select` `size="lg"`), sekcja „Inny domownik?” oraz na samym dole wersja aplikacji („Sano v0.1.0”, `apps/web/src/app/profil/page.tsx`)                                                                                                                                                                          | Zapis (`updateProfileAction`), ↑ / ↓ / Usuń / Dodaj posiłek (w kliencie), „Zmień profil” (`forgetProfileAction`)                                                         | `/` po „Zmień profil”                                                              |
| `/profil/nowy`            | Nowy profil                  | Ten sam formularz, pusty (domyślny szablon 3 posiłków)                                                                                                                                                                                                                                                                                                                                         | Zapis (`createProfileAction`)                                                                                                                                            | `/` po zapisie (profil od razu wybrany)                                            |
| `/przepisy/[id]?porcje=N` | Szczegóły przepisu           | Nazwa i grupy, czasy, makro na 1 porcję, licznik porcji, składniki „2 x sztuka (320 g)” z makro na 100 g, zamienniki w `<details>`, kroki, wskazówki                                                                                                                                                                                                                                           | − / + porcje (zwykłe linki do `?porcje=N`)                                                                                                                               | `/` („Plan dnia”). Szkic albo złe id → not-found                                   |

### Admin (`apps/admin`, port 7411, desktop-first)

Menu: Przepisy, Grupy, Produkty, Miary, Ustawienia (`apps/admin/src/features/navigation/admin-nav.tsx`). W górnym pasku na każdym ekranie obok „Sano, panel admina” jest wersja („v0.1.0”, `apps/admin/src/app/layout.tsx`).

| Trasa                                 | Ekran                       | Co pokazuje                                                                                                                                                                                                                                                                                                               | Akcje                                                                                                        | Dokąd prowadzi                                                 |
| ------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `/?szukaj=&status=&grupa=&usunieto=`  | Przepisy                    | Tabela: nazwa, status, grupy, czas, makro na porcję, liczba składników, znacznik archiwalnego produktu                                                                                                                                                                                                                    | Filtry (GET, listy `Select`, wysyłka „Filtruj”), „Dodaj przepis”                                             | `/przepisy/nowy`, `/przepisy/<id>`                             |
| `/przepisy/nowy`                      | Nowy przepis                | Formularz: nazwa, grupy, czasy, porcje bazowe, edytor składników z zamiennikami (produkt w `Combobox`, miara w `Select`), kroki, wskazówki, podgląd makro na żywo                                                                                                                                                         | Zapis (`createRecipeAction`)                                                                                 | `/przepisy/<id>?dodano=1`                                      |
| `/przepisy/[id]?dodano=`              | Edycja przepisu             | Formularz (gdy `can.edit`) albo podgląd, braki do publikacji, przyciski statusu                                                                                                                                                                                                                                           | Zapis (`updateRecipeAction`), Opublikuj… / Archiwizuj… / Usuń szkic… (`changeRecipeStatusAction`, pole `op`) | `/?usunieto=1` po usunięciu                                    |
| `/produkty?szukaj=&status=&usunieto=` | Produkty                    | Tabela: nazwa, status, makro na 100 g, miary, liczba przepisów                                                                                                                                                                                                                                                            | Filtry (GET, lista `Select`, wysyłka „Filtruj”), „Dodaj produkt”                                             | `/produkty/nowy`, `/produkty/<id>`                             |
| `/produkty/nowy`                      | Nowy produkt                | Formularz: nazwa, kcal / B / T / W na 100 g (z ostrzeżeniem kcal na żywo), miary ze słownika z wagą                                                                                                                                                                                                                       | Zapis (`createProductAction`)                                                                                | `/produkty/<id>?dodano=1`                                      |
| `/produkty/[id]?dodano=`              | Produkt                     | Formularz (tylko szkic) z ostrzeżeniem kcal na żywo albo odczyt z ostrzeżeniem z zapisanych wartości, przepisy używające produktu, przyciski statusu                                                                                                                                                                      | Zapis (`updateProductAction`), Opublikuj / Archiwizuj / Usuń (`changeProductStatusAction`)                   | `/produkty?usunieto=1` po usunięciu                            |
| `/grupy`                              | Grupy przepisów             | Lista grup z liczbą przepisów                                                                                                                                                                                                                                                                                             | Dodaj, zmień nazwę, usuń                                                                                     | ta sama strona                                                 |
| `/miary`                              | Miary                       | Słownik miar z liczbą produktów                                                                                                                                                                                                                                                                                           | Dodaj, zmień nazwę, usuń                                                                                     | ta sama strona                                                 |
| `/ustawienia`                         | Ustawienia                  | Progi ostrzeżeń kcal produktu i zamiennika (%)                                                                                                                                                                                                                                                                            | Zapis (`updateSettingsAction`)                                                                               | ta sama strona                                                 |
| `/komponenty`                         | Komponenty (strona robocza) | Podgląd `Select`, `MultiSelect` i `Combobox` z `@sano/ui/select`: sekcje „Kontrolowane”, „W formularzu (FormData)”, „Błąd i blokada”, „Przypadki brzegowe”, „Pole wymagane”, „W kontenerze z overflow”, „Na dole strony”, „Lista z wyszukiwaniem (Combobox)” (z przyciskiem „Ustaw z zewnątrz: Banan”). Bez danych z bazy | Wybór wartości, wysłanie przykładowego formularza (pokazuje zawartość FormData), reset                       | brak; strona nie jest podlinkowana w menu, wchodzi się adresem |

## 4. Przypadki użycia

Opisane przypadki: 9 działających w web i 11 w adminie, razem 20. Pokrywają wszystkie 12 operacji fasady web (w tym `day.changeState`) i 24 operacje fasady admina. UC-W8 (zmiana porcji posiłku w planie) został usunięty z kodu i zostaje tu tylko jako notka.

Wspólny wzorzec błędów (`apps/*/src/features/forms/action-result.ts`, funkcja `toFormError`):

- `ZodError` (złe wejście): błędy trafiają do pól po ścieżce (`meals.2.timeTo`), a nad formularzem pojawia się „Popraw zaznaczone pola.”.
- `ValidationError` (reguła domeny przypisana do pól, np. produkt zarchiwizowany w wierszu 3): błędy trafiają do pól i nad formularz.
- `ConflictError` (zajęta nazwa, równoległy zapis): komunikat trafia do pola `field` albo nad formularz.
- `DomainError` (złamana reguła domeny): komunikat nad formularzem.
- `NotFoundError`: strona not-found.
- Każdy inny błąd leci dalej do error boundary, bo to awaria, a nie zła dana.

### Web

#### UC-W1. Wybór profilu

- Aktor: domownik. Cel: wskazać, czyj plan oglądać.
- Warunki wstępne: brak ciasteczka `sano-profile` albo wskazuje ono nieistniejący profil.
- Scenariusz główny:
  1. Użytkownik wchodzi na `/`. `loadCurrentProfile()` zwraca `null`, więc strona pokazuje `ProfileChooser`.
  2. `profiles.list` zwraca profile posortowane po nazwie.
  3. Użytkownik klika nazwę. `selectProfileAction` woła `profiles.get`, żeby sprawdzić, czy profil istnieje.
  4. Akcja zapisuje ciasteczko i robi `redirect("/")`.
- Alternatywy:
  - Brak profili: „Nie ma jeszcze profili. Utwórz pierwszy: nazwa, cel kcal i posiłki w ciągu dnia.”
  - Złe id albo usunięty profil (`NotFoundError` / `ZodError`): ciasteczko nie jest zapisywane i użytkownik wraca na `/`, bez komunikatu błędu.
  - Ciasteczko z nieistniejącym profilem jest traktowane jak brak profilu, bez błędu (`apps/web/src/features/profile/current-profile.ts`).
- Wynik: ciasteczko `sano-profile` = id profilu.
- Gdzie: `apps/web/src/app/page.tsx` → `features/profile/profile-chooser.tsx` → `features/profile/actions.ts#selectProfileAction` → `ListProfiles`, `GetProfile` (`packages/core/src/application/meal-planning/profiles.ts`) → `Profile.restore` (mapper).

#### UC-W2. Utworzenie profilu

- Aktor: domownik. Cel: nowa osoba z celem kcal i szablonem posiłków.
- Warunki wstępne: w słowniku jest co najmniej jedna grupa przepisów (jest potrzebna jako grupa posiłku).
- Scenariusz główny:
  1. `/profil/nowy` ładuje grupy (`recipeGroups.list`) i pokazuje `ProfileForm`.
  2. Użytkownik wpisuje nazwę, cel kcal i układa posiłki (nazwa, pora: przedział / godzina / dowolna, grupa).
  3. Formularz wysyła pola proste jako tekst, a posiłki jako JSON w ukrytym polu `meals`. Pora i grupa to `Select` z `@sano/ui/select` (`size="lg"`, cel dotyku 44 px), kontrolowane przez `value` i `onValueChange`; same `Select`-y nie mają `name`, bo wartość idzie w JSON-ie, a nie jako pole formularza.
  4. `createProfileAction` → `profiles.create`: zod (`profileDetailsInput`), unikalność nazwy, istnienie grup, `Profile.create`, zapis.
  5. Akcja zapisuje ciasteczko profilu i robi `redirect("/")`.
- Błędy (przykłady z kodu):
  - „Podaj nazwę profilu”, „Cel kcal: od 800 do 6000”, „Cel kcal: podaj liczbę całkowitą”.
  - „Dodaj co najmniej jeden posiłek”, „Najwyżej 8 posiłków”.
  - Pora: „Godzina w formacie GG:MM, np. 7:30”, „Podaj godzinę”, „Podaj początek przedziału”, „Podaj koniec przedziału”, „Koniec musi być później niż początek”.
  - „Wybierz grupę przepisów”; grupa usunięta w międzyczasie: „Ta grupa nie istnieje (mogła zostać usunięta). Wybierz inną.” (`ValidationError` na `meals.N.groupId`).
  - Zajęta nazwa (bez rozróżniania wielkości liter): „Profil „X” już istnieje” (pole `name`).
  - Zepsuty JSON posiłków: „Nie udało się odczytać posiłków. Odśwież stronę i spróbuj ponownie.”
- Wynik: wiersze `Profile` + `ProfileMeal` (pozycje 1..N), ciasteczko.
- Gdzie: `apps/web/src/app/profil/nowy/page.tsx` → `features/profile/profile-form.tsx` (`ProfileFields`, `Select`) → `features/profile/actions.ts#createProfileAction` → `CreateProfile` (`packages/core/src/application/meal-planning/profiles.ts`) → `Profile.create`, `MealTime.of` (`packages/domain/src/meal-planning/profile.ts`, `meal-time.ts`) → `PrismaProfileRepository.save`.

#### UC-W3. Zmiana profilu: cel kcal i szablon posiłków

- Aktor: domownik. Cel: poprawić cel albo zmienić liczbę, pory i grupy posiłków.
- Warunki wstępne: profil wybrany.
- Scenariusz główny:
  1. `/profil` ładuje profil (`profiles.get`, razem z `version` = `updatedAt`) i grupy.
  2. Użytkownik zmienia pola i zapisuje. Formularz odsyła `version`.
  3. `updateProfileAction` sprawdza, czy `profileId` z `.bind` zgadza się z ciasteczkiem.
  4. `profiles.update`: zod, porównanie wersji, unikalność nazwy, istnienie grup, `profile.update(...)`, zapis z `expectedVersion`.
  5. `refresh()` i komunikat „Zapisano profil.”.
- Błędy:
  - Profil z innej karty: „W innej karcie wybrano inny profil. Odśwież stronę.”
  - Wersja nieaktualna: „Profil zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę: niezapisane zmiany trzeba będzie wprowadzić ponownie.”
  - Pozostałe jak w UC-W2.
- Wynik: szablon zastąpiony w całości. **Zapisane dni się nie zmieniają**, bo mają kopię nazwy, pory i grupy. Zmienia się tylko podgląd dni jeszcze niezapisanych.
- Gdzie: `apps/web/src/app/profil/page.tsx` → `features/profile/actions.ts#updateProfileAction` → `UpdateProfile` → `Profile.update` → `PrismaProfileRepository.save(profile, expectedVersion)`.

#### UC-W4. Zmiana profilu (wylogowanie z profilu)

- Aktor: domownik. Cel: oddać telefon innemu domownikowi.
- Scenariusz: „Zmień profil” na `/profil` → `forgetProfileAction` usuwa ciasteczko → `redirect("/")` → ekran wyboru (UC-W1).
- Wynik: ciasteczko usunięte, dane profilu zostają. Brak use case'u w core, bo to tylko operacja na ciasteczku.
- Gdzie: `apps/web/src/features/profile/actions.ts#forgetProfileAction`.

#### UC-W5. Podgląd planu dnia i tygodnia

- Aktor: domownik. Cel: zobaczyć, co i ile zje danego dnia na tle celu kcal.
- Warunki wstępne: profil wybrany.
- Scenariusz główny:
  1. `resolveSelectedDay()` czyta ciasteczko `sano-day` (`data@dzieńWyboru`) i woła `day.resolve`.
  2. `day.resolve` zwraca wybraną datę tylko wtedy, gdy wybrano ją dziś i mieści się w zakresie 1900–2999. W każdym innym przypadku zwraca dziś w strefie `APP_TIME_ZONE` (domyślnie `Europe/Warsaw`).
  3. Równolegle: `day.week` (7 dni pon–nd z zaplanowanymi kcal i flagą „ma przepis”) oraz `day.get` (posiłki, makro, sumy).
  4. `day.get` czyta zapisany plan, a jeśli go nie ma, buduje **niezapisany podgląd** z szablonu (`DayPlan.fromTemplate`). Sam odczyt niczego nie zapisuje.
  5. Makro liczy `summarizeDay`: każdy posiłek to **1 porcja** przepisu (`MEAL_SERVINGS = Servings.of(1)`, `packages/domain/src/meal-planning/day-summary.ts`). `planned` = wszystko poza pominiętymi, `eaten` = tylko zjedzone. Porównania z celem liczy `compareWithKcalGoal` (UNDER / MET / OVER) dwa razy: `plannedVsGoal` i `eatenVsGoal`. DTO ma też `canMarkEaten` (`canMarkEatenOn(date, today)`).
  6. `DaySummary` (`apps/web/src/features/day-plan/day-summary.tsx`):
     - główna liczba: spożyte kcal („X kcal spożyte”) i „cel Y kcal”;
     - pasek w dwóch warstwach (zaplanowane jaśniej, spożyte pełnym kolorem, kolor ostrzegawczy przy OVER), ozdobny (`aria-hidden`);
     - „Zaplanowane X kcal.” z komunikatem: „Zostało X kcal do celu (Y%).” (procent w dół), „Plan osiąga cel.” albo „Ponad cel o X kcal (Y% celu).” (procent w górę);
     - tabela makro: wiersze „Spożyte” i „Zaplanowane”, kolumny Kalorie / Białko / Tłuszcze / Węgle (`th scope`).
  7. Karta posiłku (`meal-card.tsx`): nazwa z plakietką stanu („Zjedzony” / „Pominięty”, zaplanowany bez plakietki), pora, nazwa przepisu (link `/przepisy/<id>?porcje=1`) z kcal w tej samej linii, pod spodem `MacroFacts` (B / T / W). Zjedzony i pominięty są zwinięte: makro pod „Makroskładniki” w natywnym `<details>`. Pominięty przepis jest przekreślony w kolorze `muted`.
  8. Pod podsumowaniem, tylko dla dnia przyszłego, w którym jakiś posiłek ma przepis: jedna podpowiedź „To przyszły dzień: posiłki oznaczysz jako zjedzone w dniu posiłku albo później.” (`day-plan-view.tsx`, id `eaten-hint`).
- Alternatywy:
  - Posiłek bez przepisu: „Brak przepisu. Wybierz z grupy „X”.”. Gdy grupę usunięto: „Brak przepisu.”. Pominięty bez przepisu: „Pominięty, bez przepisu.”.
  - Przepis archiwalny w zapisanym dniu: „Ten przepis wycofano z aplikacji: zostaje w tym dniu, ale nie da się go wybrać ponownie.”
- Wynik: brak zmiany stanu.
- Gdzie: `apps/web/src/app/page.tsx` → `features/day-plan/selected-day.ts`, `week-bar.tsx`, `day-plan-view.tsx`, `meal-card.tsx`, `day-summary.tsx`, `features/nutrition/nutrition-facts.tsx#MacroFacts` → `ResolveDay`, `GetWeek`, `GetDayPlan` (`packages/core/src/application/meal-planning/day-plan.ts`) → `DayPlan.fromTemplate`, `summarizeDay`, `compareWithKcalGoal`, `canMarkEatenOn`, `weekOf` (`packages/domain/src/meal-planning/*`).

#### UC-W6. Wybór dnia

- Aktor: domownik. Cel: zaplanować inny dzień tygodnia albo dowolną datę.
- Scenariusz główny:
  1. Klik w dzień paska, ← / →, „Dziś” albo wybór w kalendarzu (`DatePicker` wysyła formularz od razu, ale tylko dla daty w zakresie `MIN_PLAN_DATE`–`MAX_PLAN_DATE`).
  2. `selectDayAction`: jeśli data to dziś, usuwa ciasteczko `sano-day`. W przeciwnym razie zapisuje `data@dziś` (ciasteczko sesyjne).
  3. `refresh()` i ponowny render jak w UC-W5.
- Alternatywy: zła data w ciasteczku → `day.resolve` daje dziś, bez błędu. Następnego dnia wybór wygasa (na telefonie ciasteczko sesyjne żyje tygodniami, ADR 005 pkt 4).
- Wynik: zmienione ciasteczko, brak zapisu w bazie.
- Gdzie: `apps/web/src/features/day-plan/week-bar.tsx`, `date-picker.tsx`, `actions.ts#selectDayAction` → `ResolveDay`.

#### UC-W7. Wybór przepisu do posiłku

- Aktor: domownik. Cel: przypisać przepis do posiłku wybranego dnia.
- Warunki wstępne: profil wybrany, posiłek ma grupę.
- Scenariusz główny:
  1. „Wybierz przepis” → `/posilek/N`. Strona ustala dzień (`resolveSelectedDay`), czyta plan (`day.get`) i bierze posiłek N.
  2. `recipes.list({ groupId: grupa posiłku, query })` zwraca opublikowane przepisy tej grupy z makro na porcję, po nazwie.
  3. Użytkownik opcjonalnie szuka (`?szukaj=`, formularz GET) i klika „Wybierz”.
  4. Formularz odsyła `PlanContext` (profil, data, `profileVersion`) i `recipeId`.
  5. `chooseRecipeAction` → `day.chooseRecipe` → `changeDay` → `DayPlan.chooseRecipe`. Domena sprawdza, czy przepis jest opublikowany i należy do grupy posiłku.
  6. Zapis: pierwszy zapis tworzy dzień z szablonu, kolejne aktualizują go z kontrolą wersji. Potem `redirect("/")`.
- Alternatywy i błędy:
  - Grupę posiłku usunięto: „Grupę tego posiłku usunięto, więc w tym dniu nie da się wybrać przepisu. Nowe dni biorą grupy z szablonu w profilu.”
  - Pusta grupa: „W tej grupie nie ma jeszcze przepisów.”. Brak wyników: „Nic nie pasuje. Zmień frazę.”.
  - Przepis zarchiwizowany w międzyczasie: „Przepisu „X” nie można wybrać: nie jest opublikowany”.
  - Przepis spoza grupy (np. spreparowany POST): „Przepisu „X” nie można wybrać: nie należy do grupy posiłku „Y””.
  - Przepis nie istnieje: „Tego przepisu już nie ma. Odśwież listę.”.
  - Inny profil w ciasteczku: „W innej karcie wybrano inny profil. Odśwież stronę.”.
  - Szablon zmienił się przed pierwszym zapisem dnia: „Posiłki w profilu zmieniły się w międzyczasie. Odśwież stronę.”.
  - Dwa konflikty zapisu z rzędu: „Plan dnia zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę.”. Pierwszy konflikt jest ponawiany automatycznie.
  - Profil usunięty albo zepsute ciasteczko: przekierowanie na wybór profilu.
- Wynik: `MealSlot.recipeId` ustawione. Stan: pominięty wraca do zaplanowanego (wybór przepisu oznacza, że posiłek jednak będzie, ADR 005 pkt 7), zjedzony zostaje zjedzony (korekta tego, co faktycznie zjedzono). Kod: `DayPlan.chooseRecipe`.
- Gdzie: `apps/web/src/app/posilek/[n]/page.tsx` → `features/recipe-choice/recipe-choice.tsx`, `choose-recipe-button.tsx` → `features/day-plan/actions.ts#chooseRecipeAction` → `ChooseMealRecipe` (`packages/core/src/application/meal-planning/day-plan.ts`) → `DayPlan.chooseRecipe` (`packages/domain/src/meal-planning/day-plan.ts`) → `PrismaDayPlanRepository.save`. Pełny przepływ w sekcji 9.

#### UC-W8. Zmiana liczby porcji posiłku (usunięty 2026-12-02)

- Posiłek w planie to zawsze 1 porcja przepisu. Usunięte: `DayPlan.changeServings`, use case `ChangeMealServings` (`day.changeServings`), `MealSlot.servings` (kolumna usunięta migracją `packages/db/prisma/migrations/20261202120000_drop_meal_slot_servings`), `MealDto.servings`, komponent `meal-servings.tsx`, akcja `changeServingsAction` i formater `formatForServings`.
- Dlaczego: użytkownik planuje to, co sam zje, a na więcej osób gotuje osobno (`tasks/lessons.md`, ADR 005 pkt 6). Liczbę porcji zmienia się tylko na ekranie przepisu (UC-W9), bez zapisu.
- Skutek migracji: zapisane dni z porcjami > 1, także przeszłe „spożyte”, liczą się teraz jako 1 porcja (ADR 005, „Konsekwencje”).

#### UC-W9. Podgląd przepisu z zamiennikami (z porcjami)

- Aktor: domownik. Cel: zobaczyć, ile czego odważyć i czym można to zastąpić.
- Scenariusz główny:
  1. Link z karty posiłku: `/przepisy/<id>?porcje=1` (zawsze 1, bo posiłek to 1 porcja).
  2. `loadRecipe` parsuje `?porcje` (tylko liczba całkowita 1–20; inaczej porcje bazowe) i woła `recipes.details`.
  3. `GetRecipeDetails` odrzuca szkic (`isViewableInApp`), ładuje produkty i wywołuje `scaleRecipe` dla wybranej liczby porcji.
  4. Ekran pokazuje makro na 1 porcję, składniki i zamienniki przeliczone na N porcji oraz makro każdego wiersza na 100 g.
  5. „−” / „+” to zwykłe linki do `?porcje=N±1` (`replace`, `scroll={false}`). Przeliczenie zawsze robi serwer.
  6. Gdy przepis ma `baseServings` > 1, pod pytaniem „Ile porcji chcesz zrobić?” stoi stale „Zalecana liczba porcji: N” (także po −/+, żeby było wiadomo, do czego wrócić). Zastąpiło dawne „Przepis bazowo: N”, które pokazywało się tylko po zmianie liczby; przy `baseServings` = 1 nie ma żadnej podpowiedzi (`servings-stepper.tsx#ServingsStepper`).
- Alternatywy: szkic, nieistniejące id albo id niebędące UUID → not-found. Archiwalny przepis się otwiera.
- Wynik: brak zmiany stanu. Porcje na tym ekranie **nie** zapisują się w planie dnia i nie zmieniają jego makro: to tylko kalkulator „ile przygotować”.
- Gdzie: `apps/web/src/app/przepisy/[id]/page.tsx` → `features/recipes/load-recipe.ts`, `recipe-details.tsx`, `servings-stepper.tsx`, `ingredient-list.tsx` → `GetRecipeDetails` (`packages/core/src/application/recipes/get-recipe-details.ts`) → `scaleRecipe` (`packages/domain/src/recipes/portion-calculator.ts`).

#### UC-W10. Oznaczenie posiłku: zjedzony / pominięty / cofnięcie

- Aktor: domownik. Cel: zapisać, co faktycznie zjadł, żeby „spożyte” pokazywało prawdę.
- Warunki wstępne: profil wybrany. „Zjedzony” wymaga przepisu i dnia dzisiejszego albo wcześniejszego, „Pomiń” działa zawsze.
- Scenariusz główny:
  1. Karta posiłku pokazuje w jednej linii: „Zmień” / „Wybierz przepis” (link do `/posilek/N`), „Pomiń”, „Zjedzony” (ten tylko przy posiłku z przepisem). Przyciski mają `Button` `size: "fill"` (≥ 44 px, dzielą wiersz po równo) i ikony z `@sano/ui` (`SwapIcon`, `SkipIcon`, `CheckIcon`).
  2. „Pomiń” i „Zjedzony” to przełączniki z `aria-pressed`. Klik na nieaktywnym wysyła stan docelowy (`SKIPPED` / `EATEN`), klik na aktywnym wysyła `PLANNED` (cofnięcie). Można przejść wprost zjedzony ↔ pominięty.
  3. Formularz wysyła `PlanContext` (profil, data, `profileVersion`), `state` (wartość klikniętego przycisku) i ukryte `from` (stan widoczny na ekranie). W trakcie zapisu oba przyciski są wyłączone (`disabled={pending}`).
  4. `changeMealStateAction` (`apps/web/src/features/day-plan/actions.ts`) sprawdza profil z ciasteczkiem i woła `getWebCore().day.changeState`.
  5. `ChangeMealState.execute` (`packages/core/src/application/meal-planning/day-plan.ts`): zod (`changeMealStateInput`: `state` i `from` z `MEAL_STATES`), potem `changeDay` z funkcją zmiany:
     - jeśli stan w bazie różni się i od `from`, i od `state`, rzuca `ConflictError` (zmiana z nieaktualnej karty mogłaby po cichu cofnąć cudzą zmianę). Stan równy docelowemu przechodzi (ponowienie, dwuklik);
     - `plan.changeMealState(position, state, clock.today())`.
  6. Domena (`DayPlan.changeMealState`, `packages/domain/src/meal-planning/day-plan.ts`): `EATEN` tylko gdy `canMarkEatenOn(date, today)` (`date <= today`, daty RRRR-MM-DD porównywane jak tekst) i posiłek ma przepis. `SKIPPED` i `PLANNED` zawsze. Wynik przechodzi przez `DayPlan.create`, który ma niezmiennik „zjedzony tylko z przepisem”.
  7. Zapis jak w UC-W7 (pierwszy zapis tworzy dzień z szablonu), potem `refresh()`. Podsumowanie dnia przelicza spożyte i zaplanowane.
- Alternatywy i błędy:
  - Dzień przyszły: „Zjedzony” ma `aria-disabled` (nie `disabled`), więc dostaje fokus, a czytnik przeczyta podpowiedź przez `aria-describedby="eaten-hint"`. Klik blokuje `onClick` (`preventDefault`). Gdyby żądanie przeszło (np. bez JS), domena odrzuci: „Posiłek z przyszłego dnia nie może być jeszcze zjedzony”.
  - Posiłek bez przepisu (spreparowane żądanie): „Najpierw wybierz przepis, potem oznacz „X” jako zjedzony”.
  - Stan zmieniony w innej karcie: „Stan posiłku zmienił się w innej karcie. Odśwież stronę.”. Uwaga: `changeDay` łapie pierwszy `ConflictError` i ponawia, więc ten błąd pojawia się po drugim, identycznym sprawdzeniu.
  - Zły `state`, `from`, `position` albo `date` (pola bez odpowiednika na ekranie): „Nie udało się zapisać zmiany. Odśwież stronę.” (`planActionError`).
  - Inny profil w ciasteczku, zmieniony szablon przed pierwszym zapisem, konflikt wersji: jak w UC-W7.
  - Komunikat błędu pokazuje się pod przyciskami (`role="alert"`).
- Wynik: `MealSlot.state` = `PLANNED` / `EATEN` / `SKIPPED`. Zjedzony posiłek wlicza się do „spożyte” i „zaplanowane”, pominięty do żadnego.
- Gdzie: `apps/web/src/features/day-plan/meal-card.tsx` → `meal-state-buttons.tsx#MealStateButtons` → `actions.ts#changeMealStateAction` → `ChangeMealState` (`packages/core/src/application/meal-planning/day-plan.ts`, wystawiony jako `day.changeState` w `meal-planning-module.ts#createDayPlanning`) → `DayPlan.changeMealState`, `canMarkEatenOn` → `PrismaDayPlanRepository.save`.

### Admin

#### UC-A1. Przegląd i filtrowanie produktów

- Aktor: admin. Cel: znaleźć produkt w katalogu.
- Scenariusz: `/produkty?szukaj=&status=` → `catalog.products.list` (wszystkie statusy, po nazwie, z liczbą przepisów używających produktu). Nieznany status w adresie oznacza brak filtra.
- Filtry (`features/products/product-filters.tsx`): pole „Szukaj” i lista statusu (`Select` z `name="status"`, `defaultValue` z adresu, opcje `STATUS_SELECT_OPTIONS` z `features/status/status.ts`) to formularz GET (`next/form`). Wysyłka tylko przyciskiem „Filtruj” (decyzja 2026-12-03), zmiana listy niczego nie wysyła. `key={"s-"+status}` odtwarza pole po nawigacji (np. „Wyczyść”), żeby pokazywało stan z adresu. Id pola ma przedrostek (`product-filter-status`), bo Next trzyma poprzednią stronę w DOM (`<Activity>`) i te same id na dwóch stronach wiązałyby etykietę z ukrytym polem. Przed hydratacją lista się nie rozwija (to komponent kliencki), ale formularz wysyła wartość z adresu; użytkownik to zaakceptował (sekcja 13, „Ustalone” 11).
- Gdzie: `apps/admin/src/app/produkty/page.tsx` → `features/products/product-filters.tsx`, `features/products/product-table.tsx` → `ListProducts` (`packages/core/src/application/catalog/list-products.ts`).

#### UC-A2. Utworzenie produktu

- Aktor: admin. Cel: dodać składnik bazowy z makro na 100 g.
- Scenariusz główny:
  1. `/produkty/nowy`: nazwa, kcal, białko, tłuszcze, węglowodany (przecinek dozwolony: „2,5”), miary ze słownika z wagą. Miara w wierszu to `Select` (placeholder „Wybierz miarę…”). Akcja czyta `measureUnitId`, `measureId` i `measureGrams` przez `formData.getAll` i paruje je po indeksie, więc każdy wiersz musi wysłać wszystkie trzy wartości, także pustą. `Select` z `name` nie wysyła nic dla wartości spoza listy (np. miara usunięta ze słownika), co przesunęłoby kolejne wiersze. Dlatego wiersz ma własny ukryty `<input name="measureUnitId">` z wartością `row.unitId` albo `""`, gdy nie ma jej w `unitOptions`, a `Select` nie dostaje `name` (`features/products/product-form.tsx`). Wiersz z `""` kończy się błędem „Wybierz miarę” (`unitId` w `packages/core/src/application/catalog/product-input.ts`), pokazanym przy polu (`measures.N.unitId`).
  2. `createProductAction` → `catalog.products.create`: zod, unikalność nazwy, nazwy miar ze słownika, `Product.draft` (pełne niezmienniki), zapis.
  3. `redirect("/produkty/<id>?dodano=1")`.
- Błędy:
  - „Podaj nazwę produktu”, „Kalorie: najwyżej 900”, „Białko: podaj liczbę, np. 2,5”, „Waga miary musi być większa od 0”, „Ta miara jest już wyżej na liście”.
  - Domena: „Suma białka, tłuszczów i węglowodanów nie może przekroczyć 100 g na 100 g”.
  - „Produkt „X” już istnieje” (pole `name`).
  - Miara usunięta w międzyczasie: „Wybrana miara nie istnieje w słowniku (mogła zostać usunięta)”.
- Wynik: produkt w stanie `DRAFT` z miarami.
- Gdzie: `apps/admin/src/features/products/new-product-form.tsx` → `actions.ts#createProductAction` → `CreateProduct` (`packages/core/src/application/catalog/save-product.ts`) → `Product.draft` (`packages/domain/src/catalog/product.ts`).

#### UC-A3. Edycja szkicu produktu i kontrola kcal

- Aktor: admin. Cel: poprawić produkt przed publikacją.
- Warunki wstępne: produkt jest szkicem (formularz pokazuje się tylko przy `can.edit`).
- Scenariusz główny:
  1. `/produkty/<id>` → `catalog.products.get`: produkt, przepisy, które go używają, `kcalCheck` (`checkKcalConsistency` z progiem z ustawień) i dozwolone operacje `can`.
  2. Zapis → `catalog.products.update` → `product.update(details)` → `save(product, expectedStatus)`.
  3. `refresh()`, „Zapisano zmiany.”.
  4. Ostrzeżenie kcal jest **na żywo**, przed zapisem: `ProductForm` na każdą zmianę pól kcal / B / T / W woła `previewProductKcal(pola, kcalTolerancePercent)` (`packages/core/src/preview.ts`) i przekazuje wynik do `KcalWarning variant="live"`. Próg (`productKcalTolerancePercent`) dostarcza serwer: strona produktu z `product.kcalCheck.tolerancePercent`, strona nowego produktu z `settings.get` (`new-product-form.tsx`). W widoku tylko do odczytu (produkt opublikowany lub archiwalny) ostrzeżenie liczy serwer z zapisanych wartości (`kcalCheck` z `GetProduct`) i pokazuje je pod wartościami odżywczymi (`KcalWarning variant="saved"`); nad formularzem ostrzeżenia już nie ma.
- Błędy:
  - Edycja nieszkicu (spreparowany POST): „Nie można edytować produktu „X”: nie jest szkicem”.
  - Miara spoza produktu: „Miara „X” nie należy do tego produktu”.
  - Status zmieniony w innej karcie: „Produkt zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.” (`ConflictError`, `prisma-product-repository.ts`).
- Ostrzeżenie (nie blokada): „Sprawdź kalorie: nie zgadzają się z makroskładnikami.” z wartościami wpisanymi i wyliczonymi („Wpisano X, a z makro (4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu) wychodzi Y (różnica Z%). Próg ostrzeżenia: P%”). Wariant `live` dopisuje „(z ustawień)” i nie ma linku do ustawień (przejście gubiłoby niezapisane pola), wariant `saved` ma link „ustawieniach”.
- Kiedy podgląd milczy (`previewProductKcal` zwraca `null`): któreś pole puste lub niepoprawne (`fieldNumber`), wartości przekraczają limity zapisu (`isPlausiblePer100g`, ta sama reguła co `assertPlausiblePer100g`: podgląd nie ostrzega, gdy zapis i tak odrzuci wartości błędem, który pokaże walidacja), albo próg z bazy jest niepoprawny (`validTolerance`: nieskończony lub ujemny, możliwy tylko po ręcznym wpisie w bazie; zamiast rzucać z domeny w trakcie renderu, podgląd się wyłącza).
- Dostępność: `KcalWarning variant="live"` ma stale obecny w DOM region `<p role="status" className="sr-only">` z samym tytułem (czytniki ekranu pomijają region, który pojawia się od razu z treścią; liczby zmieniają się z każdym klawiszem i zasypałyby ogłoszeniami). Widoczny tytuł ma wtedy `aria-hidden`, żeby nie był czytany drugi raz. Ten sam wzorzec ma `SubstituteKcalWarning` w `ingredients-editor.tsx`.
- Wynik: zmienione wartości. Miara z tą samą pozycją słownika zachowuje id (przepisy jej nie tracą). Usunięta miara → przepisy dostają `measureId = null` i pokazują same gramy.
- Gdzie: `apps/admin/src/app/produkty/[id]/page.tsx` → `features/products/product-details.tsx`, `product-form.tsx` → `actions.ts#updateProductAction` → `GetProduct`, `UpdateProduct` → `Product.update`. Ostrzeżenie: `features/products/kcal-warning.tsx` (`KcalWarning`), na żywo `previewProductKcal` (`packages/core/src/preview.ts`), z zapisanych wartości `GetProduct` → `toKcalCheckDto` (`packages/core/src/application/catalog/kcal-check-dto.ts`, jedno mapowanie dla serwera i podglądu; `finiteOrNull` zamienia `Infinity` na `null`, bo JSON go nie zna; `KcalCheckDto.enteredKcal` to wpisane kcal) → `checkKcalConsistency` (`packages/domain/src/catalog/kcal-consistency.ts`).

#### UC-A4. Publikacja, archiwizacja i usunięcie produktu

- Aktor: admin. Cel: przenieść produkt przez cykl życia.
- Scenariusz: przycisk w `ProductStatusActions` → jedna akcja `changeProductStatusAction` z polem `op` (`publish` / `archive` / `delete`) → `PublishProduct` / `ArchiveProduct` / `DeleteProduct` → domena sprawdza przejście → `changeStatus(id, from, to)` albo `delete(id, expectedStatus)`.
- Błędy:
  - „Opublikować można tylko szkic („X”)”.
  - „Zarchiwizować można tylko opublikowany produkt („X”)”.
  - „Nie można usunąć produktu „X”: usunąć można tylko szkic, opublikowany zarchiwizuj”.
  - Wyścig z zapisem przepisu: „Nie można usunąć produktu: występuje w przepisie”.
  - „Nieznana operacja.”.
- Wynik: zmiana statusu albo usunięcie i `redirect("/produkty?usunieto=1")`. Komunikaty sukcesu: „Opublikowano produkt.”, „Zarchiwizowano produkt.”.
- Gdzie: `apps/admin/src/features/products/product-status-actions.tsx` → `actions.ts#changeProductStatusAction` → `packages/core/src/application/catalog/change-product-status.ts` → `Product.publish/archive/canBeDeleted`.

#### UC-A5. Słownik miar (lista, dodanie, zmiana nazwy, usunięcie)

- Aktor: admin. Cel: jedna nazwa „łyżka” zamiast „Łyżka” / „lyzka” (`tasks/lessons.md`).
- Scenariusz: `/miary` → `measureUnits.list` (z liczbą produktów) → dodaj / zmień nazwę / usuń.
- Błędy:
  - „Podaj nazwę miary”, „Nazwa miary: najwyżej 50 znaków”, „Miara „X” już istnieje”.
  - Usunięcie używanej: „Nie można usunąć miary „X”: używa jej 3 produkty”.
- Wynik: zmiana nazwy działa od razu we wszystkich produktach i przepisach, bo trzymają id.
- Gdzie: `apps/admin/src/app/miary/page.tsx` → `features/measures/*` → `packages/core/src/application/catalog/measure-units.ts` → `MeasureUnit` (`packages/domain/src/catalog/measure-unit.ts`).

#### UC-A6. Słownik grup przepisów

- Aktor: admin. Cel: etykiety przepisów, z których korzysta szablon posiłków.
- Scenariusz: `/grupy` → `recipeGroups.list` → dodaj / zmień nazwę / usuń.
- Błędy:
  - „Podaj nazwę grupy”, „Grupa „X” już istnieje”.
  - Usunięcie: „Nie można usunąć grupy „X”: to jedyna grupa przepisu „A”; jest w szablonie posiłków profilu „Domowy”.” (do 3 nazw, reszta „i N innych”).
  - Wyścig z szablonem: „Grupa trafiła w międzyczasie do szablonu profilu. Odśwież stronę.”.
- Wynik usunięcia:
  - przypisania do przepisów są usuwane kaskadowo;
  - zapisane dni planu tracą grupę (`SetNull`);
  - sprawdzenie i usunięcie dzieją się w jednej transakcji z `SELECT … FOR UPDATE`.
- Gdzie: `apps/admin/src/features/recipe-groups/*` → `packages/core/src/application/recipes/recipe-groups.ts` → `PrismaRecipeGroupRepository.deleteIfUnused`.

#### UC-A7. Przegląd przepisów

- Aktor: admin. Scenariusz: `/` z filtrami `szukaj`, `status` (`szkic` / `opublikowany` / `archiwalny`) i `grupa` → `recipes.list` (`ListRecipesForAdmin`): wszystkie statusy, makro na porcję, liczba składników, flaga `hasArchivedProduct`.
- Filtry (`features/recipes/recipe-filters.tsx`): status i grupa to dwa `Select` (`name="status"`, `name="grupa"`, opcja pusta „Wszystkie”, `defaultValue` z adresu, `key` z wartością), formularz GET i wysyłka tylko przyciskiem „Filtruj”, jak przy produktach (UC-A1). Id mają przedrostek `recipe-filter-*`, bo strony `/` i `/produkty` bywają jednocześnie w DOM (`<Activity>`). Przed hydratacją lista się nie rozwija, formularz wysyła wartości z adresu.
- Gdzie: `apps/admin/src/app/page.tsx` → `features/recipes/recipe-filters.tsx`, `features/recipes/recipe-list.tsx`, `recipe-table.tsx` → `packages/core/src/application/recipes/admin-recipes.ts`.

#### UC-A8. Utworzenie przepisu (z podglądem na żywo)

- Aktor: admin. Cel: nowy przepis, zapisany najpierw jako szkic.
- Scenariusz główny:
  1. `/przepisy/nowy` → `recipes.form` daje grupy, produkty do wyboru (opublikowane), ich miary i próg kcal zamienników.
  2. Admin wypełnia pola. Grupy wybiera w `MultiSelect` (fieldset „Grupy”, `name="groupId"`, `required`): jedno pole `groupId` na wybraną grupę, jak dawniej checkboxy (`getAll`), więc akcja i core się nie zmieniły. Gdy słownik grup jest pusty, zamiast pola jest tekst „Nie ma jeszcze grup. Dodaj je w słowniku grup.” z linkiem do `/grupy` (błąd serwera pokazany wtedy osobno, `role="alert"`). W edytorze składników (`ingredients-editor.tsx`, `AmountFields`) produkt to `Combobox` (placeholder „Wpisz nazwę produktu…”): wpisany fragment nazwy zawęża listę, a miara to `Select`, wyłączony, dopóki nie wybrano produktu z miarami. Opcje produktów mają `searchText` równy samej nazwie, żeby dopiski w etykiecie („(182 kcal/100 g)”, „, szkic”) nie pasowały do każdego wpisanego tekstu; lista opcji jest w `useMemo`. Zmiana produktu (także wyczyszczenie pola) zeruje miarę (`onValueChange` → `measureId: ""`). Nowy składnik i nowy zamiennik dostają od razu fokus w polu produktu (`focusKey`). Edytor składników na każdą zmianę woła `previewNutritionPerServing` (makro na porcję) i `previewSubstituteKcal` (ostrzeżenie przy zamienniku). Liczy domena, w przeglądarce.
  3. Zapis: kroki i wskazówki to powtórzone pola, składniki to JSON w polu `ingredients`.
  4. `createRecipeAction` → `recipes.create`: zod (`recipeDetailsInput`), grupy istnieją, `Recipe.draft`, `checkRecipeProducts`, zapis w transakcji.
  5. `redirect("/przepisy/<id>?dodano=1")`.
- Błędy (przykłady):
  - Brak grupy: przy wysyłce bez wyboru formularz zatrzymuje się w przeglądarce (`use-required.ts`), pokazuje „Wybierz co najmniej jedną grupę” (`requiredMessage`) i ustawia fokus na pierwszym pustym polu; bez JS albo przed hydratacją wysyłka idzie dalej i zatrzymuje ją serwer tym samym komunikatem (`recipe-input.ts`). Komunikaty pól są bez kropki na końcu, jak wszystkie błędy walidacji z serwera. Serwer pozostaje źródłem prawdy.
  - „Podaj nazwę przepisu”, „Porcje: od 1 do 20”, „Czas łączny nie może być krótszy niż czas przygotowania”.
  - „Gramy: więcej niż 0”, „Ten produkt jest już wyżej na liście składników”, „Zamiennik musi być innym produktem niż składnik”, „Ten zamiennik jest już wyżej”.
  - „Wpisz treść kroku albo usuń wiersz”.
  - Produkt-szkic albo archiwalny w nowym wierszu: „Produkt „X” jest szkicem: nie można go dodać do przepisu” (ścieżka `ingredients.2.productId`). Miara innego produktu: „Ta miara nie należy do produktu „X””.
  - Brak pola `ingredients`: „Brak listy składników w formularzu. Odśwież stronę i spróbuj ponownie.”.
  - Usunięta w międzyczasie grupa, produkt albo miara: „Grupa, produkt albo miara zniknęły w międzyczasie. Odśwież stronę.”.
- Wynik: przepis `DRAFT`, może być niepełny (bez składników i kroków).
- Gdzie: `apps/admin/src/app/przepisy/nowy/page.tsx` → `features/recipes/recipe-form.tsx` (`RecipeFields`, `MultiSelect` z `@sano/ui/select`), `ingredients-editor.tsx` (`Combobox`, `Select`) → `actions.ts#createRecipeAction` → `CreateRecipe` (`packages/core/src/application/recipes/save-recipe.ts`) → `Recipe.draft`, `checkRecipeProducts` (`packages/domain/src/recipes/recipe.ts`, `recipe-products.ts`) → `PrismaRecipeRepository.save`.

#### UC-A9. Edycja przepisu

- Aktor: admin. Warunki wstępne: przepis jest szkicem albo opublikowany (archiwalny jest tylko do odczytu).
- Scenariusz główny: `recipes.form` (z `version`; formularz ten sam co w UC-A8, grupy w `MultiSelect` z zaznaczonymi dotychczasowymi) → zapis → `recipes.update`:
  1. Porównanie wersji.
  2. Grupy.
  3. `recipe.update(...)`: opublikowany musi pozostać pełny.
  4. `checkRecipeProducts(updated, products, previous)`: archiwalny produkt może zostać w swojej dotychczasowej roli.
  5. `save(updated, { status, version })`.
- Błędy:
  - „Przepis zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę: niezapisane zmiany trzeba będzie wprowadzić ponownie.”.
  - „Nie można edytować przepisu „X”: jest zarchiwizowany”.
  - Opublikowany bez składników: „Przepis „X” nie jest gotowy do publikacji: dodaj co najmniej jeden składnik”.
  - Zamiennik przeniesiony pod inny składnik: „Składnik się zmienił, a zamiennik „X” jest zarchiwizowany: wybierz inny zamiennik”.
- Wynik: przepis zapisany w całości. Zdjęcie (`imageUrl`) zostaje bez zmian. Zmiana opublikowanego przepisu zmienia kcal także w zapisanych dniach planu (ADR 005).
- Gdzie: `apps/admin/src/app/przepisy/[id]/page.tsx` → `features/recipes/recipe-page.tsx` → `actions.ts#updateRecipeAction` → `UpdateRecipe`.

#### UC-A10. Publikacja, archiwizacja i usunięcie przepisu

- Aktor: admin. Scenariusz: `changeRecipeStatusAction` z `op`. Przyciski stoją za potwierdzeniem w `<details>` („Opublikuj…”, „Archiwizuj…”, „Usuń szkic…”).
  - `PublishRecipe`: `recipePublicationIssues` (co najmniej jeden składnik, co najmniej jeden krok, wszystkie produkty opublikowane), potem `recipe.publish()` (pełne reguły `Recipe.create`), potem `changeStatus(DRAFT → PUBLISHED)`.
  - `ArchiveRecipe`: `recipe.archive()`, potem `changeStatus`.
  - `DeleteRecipe`: tylko szkic, potem `delete(id, DRAFT)`.
- Błędy:
  - „Nie można opublikować przepisu „X”: dodaj co najmniej jeden krok; wymień archiwalny produkt „Y””.
  - „Zarchiwizować można tylko opublikowany przepis („X”)”.
  - „Nie można usunąć przepisu „X”: usunąć można tylko szkic, opublikowany zarchiwizuj”.
  - Status zmieniony w innej karcie: „Przepis zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.”.
- Wynik: „Opublikowano przepis.” / „Zarchiwizowano przepis.” albo `redirect("/?usunieto=1")`. Publikacja publikuje **zapisaną** wersję treści.
- Gdzie: `apps/admin/src/features/recipes/recipe-status-actions.tsx` → `actions.ts#changeRecipeStatusAction` → `packages/core/src/application/recipes/change-recipe-status.ts`.

#### UC-A11. Ustawienia aplikacji

- Aktor: admin. Cel: zmienić progi ostrzeżeń kcal bez wdrożenia.
- Scenariusz: `/ustawienia` → `settings.get` (brak wiersza w bazie = wartość domyślna z `DEFAULT_APP_SETTINGS`) → zapis → `settings.update` (zod 0–100, liczba całkowita) → `AppSettings.with` → upsert kluczy w jednej transakcji.
- Błędy: „Próg: podaj wartość”, „Próg: podaj liczbę całkowitą”, „Próg: od 0 do 100%”.
- Wynik: „Zapisano ustawienia.”. Nowy próg działa przy następnym wczytaniu strony: w ostrzeżeniu produktu (na żywo w formularzu i w widoku do odczytu) oraz w podglądzie zamienników. Otwarty formularz zachowuje próg sprzed zmiany, bo dostał go od serwera przy renderze.
- Gdzie: `apps/admin/src/features/settings/*` → `packages/core/src/application/settings/settings-use-cases.ts` → `AppSettings` (`packages/domain/src/settings/app-settings.ts`) → `PrismaSettingsRepository`.

#### UC-A12. Podgląd list wyboru `Select` / `MultiSelect` / `Combobox` (strona robocza)

- Aktor: deweloper lub admin. Cel: obejrzeć i sprawdzić ręcznie nowe komponenty przed użyciem w formularzach. Używają ich już formularze i filtry: profil w web (UC-W2, UC-W3: `Select`), w adminie grupy przepisu (`MultiSelect`, UC-A8, UC-A9), produkt w składniku i zamienniku (`Combobox`) oraz miary (`Select`) w przepisie i produkcie (UC-A2, UC-A3, UC-A8), filtry list (`Select`, UC-A1, UC-A7). Natywnych `<select>` w aplikacjach nie ma.
- Warunek wstępny: znajomość adresu `/komponenty`. Link w `admin-nav.tsx` nie istnieje.
- Scenariusz: 1. Wejście na `/komponenty` (Server Component, bez bazy i bez `connection()`). 2. Strona renderuje `SelectShowcase` (`"use client"`). 3. Użytkownik otwiera listę myszą lub klawiaturą i wybiera pozycję. 4. W sekcji „W formularzu (FormData)” wysyła formularz i widzi, jakie pary nazwa–wartość trafiły do `FormData`. W sekcji „Lista z wyszukiwaniem (Combobox)” wpisuje fragment nazwy produktu, wysyła formularz (akcja pokazuje `getAll("product")`) i przyciskiem „Ustaw z zewnątrz: Banan” zmienia wartość pola kontrolowanego z kodu.
- Zachowanie komponentów (`packages/ui/src/select/`):
  - Wzorzec WAI-ARIA „select-only combobox”: fokus zostaje na polu (`role="combobox"`), aktywną pozycję wskazuje `aria-activedescendant` (`use-listbox.ts#useListbox`).
  - Klawiatura: strzałki, Home/End, PageUp/PageDown, Enter/Spacja, Escape, Tab, wpisywanie pierwszych liter. Pozycje `disabled` są pomijane. Lista otwiera się w górę, gdy brakuje miejsca poniżej.
  - Lista w top layer (`use-listbox.ts`): `<ul popover="manual">` pokazywany przez `showPopover()` w `useLayoutEffect`, `position: fixed` liczone z prostokąta pola (`popupStyle`), więc kontener z `overflow` ani `z-index` jej nie przycina. `maxHeight` to najwyżej 288 px, ale nie więcej niż wolne miejsce po wybranej stronie (nie mniej niż 120 px); wysokość okna to `document.documentElement.clientHeight`, a nie `innerHeight` (przybliżenie i klawiatura ekranowa zmieniają tylko visual viewport). Lista podąża za polem przy przewijaniu strony i kontenerów, `resize` i zdarzeniach `visualViewport` (najwyżej raz na klatkę) i zamyka się, gdy pole znika z widoku (poza oknem albo poza przewijanym przodkiem), jak natywny `<select>` w Chrome. Sprzątanie efektu robi `hidePopover()` i zamyka listę także wtedy, gdy Next ukrywa stronę przez `<Activity>` (nawigacja wstecz). Bez Popover API zostaje `fixed` z `z-index`.
  - Formularze: wartość idzie przez ukryty `<input name>`. W `Select` trafia tylko wartość obecna w `options` (wartość spoza opcji nie jest wysyłana, jak w natywnym `<select>`). `MultiSelect` wysyła jeden input na wartość (odczyt przez `formData.getAll`), tylko z opcji, w kolejności `options`, bez powtórzeń.
  - Tryb kontrolowany (`value` + `onValueChange`) albo niekontrolowany (`defaultValue`), wybierany przy pierwszym renderze (`use-controllable.ts#useControllable`). `form.reset()` przywraca wartość domyślną (`useFormReset`). Ukryty input nie emituje `change`, więc kod reagujący na zmianę ma brać wartość z `onValueChange`.
  - `MultiSelect` ogłasza przełączenia czytnikowi ekranu przez region `aria-live="polite"`. Pusta lista pokazuje „Brak pozycji”.
  - `required` z `requiredMessage` (`use-required.ts#useRequired`): formularze mają `noValidate`, a ukryty `<input>` nie podlega walidacji przeglądarki, więc pole samo pilnuje wysyłki. Nasłuch `submit` w fazie capture na formularzu: puste pole robi `preventDefault` i renderuje komunikat przez `flushSync` (pole dostaje `aria-invalid`, `aria-describedby` i `data-required-missing`); zwykły nasłuch robi `stopPropagation` (zatrzymuje `onSubmit` i `<form action>` Reacta, które działają na korzeniu) i daje fokus pierwszemu polu z `data-required-missing`, czyli pierwszemu pustemu w kolejności dokumentu. Komunikat ma `role="alert"`. Działa jak CSS `:user-invalid`: po pierwszej próbie wraca od razu, gdy pole znów opróżnić; znika po wyborze i `form.reset()`. Wysyłka przed hydratacją idzie bez tej kontroli, a walidacja w Server Action zostaje źródłem prawdy. Zablokowane pole nie jest sprawdzane.
  - Pozostałe uwagi: `size="lg"` (44 px) używa profil w `apps/web`.
  - `Combobox` (`select/combobox.tsx`, WAI-ARIA „combobox with list autocomplete”): fokus jest w polu tekstowym (`<input role="combobox" aria-autocomplete="list">`), `useListbox` pracuje w trybie `editable`:
    - Filtrowanie: wpisany tekst zawęża listę po fragmencie `searchText ?? label`, bez wielkości liter i polskich znaków (`normalize.ts#normalizeForSearch`: „lo” znajdzie „Łosoś”; `ł` osobno, bo NFD go nie rozkłada). Znormalizowane teksty opcji liczą się raz na listę opcji (`useMemo`). `searchText` (`types.ts`) pozwala szukać po samej nazwie, gdy etykieta ma dopiski.
    - Brak wyników: lista pokazuje `<li role="presentation">` z tekstem „Brak pasujących pozycji” (`noResultsText`), a nie pozycję do wyboru. Region `aria-live="polite"` ogłasza „1 wynik”, „3 wyniki”, „5 wyników” (`normalize.ts#resultsLabel`, polska odmiana) albo brak wyników, tylko gdy lista jest otwarta i użytkownik pisał.
    - Id pozycji: z wartości, a nie z indeksu (`optionKey`, znaki spoza `A-Za-z0-9_-` zamieniane na `_`), żeby po zawężeniu listy ten sam id nie wskazywał innej pozycji i czytnik ogłosił zmianę `aria-activedescendant`.
    - Klawiatura: strzałki wybierają pozycję (przy zamkniętej liście otwierają ją), Enter zatwierdza podświetloną pozycję. Znaki, Spacja, Home i End należą do pola. Tab zatwierdza podświetloną pozycję i przechodzi dalej (jak w `Select`). Escape zamyka listę i przywraca nazwę wybranej pozycji (`stopPropagation`, żeby nie zamknął okna dialogowego wokół pola). Podczas kompozycji IME (`isComposing`) klawisze są ignorowane, bo Enter zatwierdza wtedy tekst, a nie wybór.
    - Pusty tekst: nic nie jest podświetlone. Enter przy otwartej liście bez podświetlenia nie wysyła formularza, tylko kończy edycję (`commitQuery`). Jeśli tekst jest pusty, a wybór niepusty, wybór jest czyszczony (`onValueChange("")`), także przy wyjściu z pola; każdy inny wpisany tekst bez wyboru wraca do nazwy wybranej pozycji.
    - Klik w pole zaznacza tekst (wpisywanie zastępuje nazwę, nie dopisuje do niej) i otwiera listę na wybranej pozycji (`openAtSelected`). Szewron (tylko dla myszy, `aria-hidden`) przełącza listę bez zabierania fokusu.
    - Zmiana `value` z zewnątrz w trakcie pisania (np. reset wiersza): pole porzuca wpisany tekst i pokazuje nazwę nowej wartości (`shownValue` porównywane z `current` w trakcie renderu).
    - `required`/`requiredMessage` (domyślnie „Wybierz pozycję”) przez ten sam `useRequired` co `Select`; `name` wysyła ukryty input tylko dla wybranej pozycji z `options`. `form.reset()` czyści wpisany tekst i wraca do `defaultValue`.
    - Znane ograniczenie (JSDoc w `combobox.tsx`): przed użyciem w `apps/web` sprawdzić klawiaturę ekranową iOS (lista liczy miejsce z layout viewport), rozmiar tekstu pola (`text-base`, inaczej iOS przybliża stronę) i cel dotyku szewronu (< 44 px). Dlatego w web na razie tylko `Select`.
  - Nowe w `use-listbox.ts`: opcje `editable` i `optionKey` oraz metody `openAtSelected`, `openAt`, `highlight`; typy zdarzeń uogólnione z `HTMLDivElement` na `HTMLElement`.
- Wynik: brak zmiany stanu, brak zapisu do bazy.
- Gdzie: `apps/admin/src/app/komponenty/page.tsx` → `apps/admin/src/features/ui-showcase/select-showcase.tsx` → `packages/ui/src/select.ts` (wejście `@sano/ui/select`) → `select/select.tsx`, `select/multi-select.tsx`, `select/combobox.tsx`, `select/normalize.ts`, `select/parts.tsx`, `select/use-listbox.ts`, `select/use-required.ts`. Domena i core nie biorą udziału.

### Proces deweloperski (poza aplikacją)

#### UC-D1. Wydanie nowej wersji aplikacji web i/lub admin

- Aktor: deweloper (z linii poleceń, nie ma ekranu). Cel: każda aplikacja ma własną wersję SemVer i changelog dla użytkownika, a numer widać w działającej aplikacji i w obrazie Dockera (po co: ADR 006, „Kontekst”).
- Warunki wstępne: zmiana widoczna dla użytkownika jest w working tree; repo bez GitHuba (stąd Changesets, a nie release-please). Zależności zainstalowane (`@changesets/cli` 3.1.0 w `package.json`).
- Scenariusz główny:
  1. Razem ze zmianą: `pnpm changeset add --minor @sano/web -m "Lista zakupów z planu tygodnia."` (kilka aplikacji: `--minor @sano/web --patch @sano/admin`). Powstaje `.changeset/<losowa-nazwa>.md`: frontmatter `"@sano/web": minor` plus jedno zdanie po polsku. Plik można napisać ręcznie. Poziom: `minor` = nowa funkcja, `patch` = poprawka; do 1.0 bez `major` (`docs/conventions.md#wersje-i-changelog`).
  2. Po `git add`, przed commitem: `pnpm release:status` (`changeset status --verbose`). Pokazuje, które aplikacje dostaną jaką wersję. Kod wyjścia 1 = `apps/*` zmieniły się względem `master` bez changesetu.
  3. Wydanie: `pnpm release:version` (`changeset version`): podbija `version` w `apps/*/package.json`, dopisuje na górę `apps/*/CHANGELOG.md` i usuwa zużyte pliki z `.changeset/` (zostaje `config.json` i `README.md`).
  4. Przegląd changelogu i commit `chore: release`.
  5. `pnpm release:tag` (`changeset tag`): tagi git `@sano/web@X.Y.Z` i `@sano/admin@X.Y.Z` (działa, bo `privatePackages: { version: true, tag: true }`).
  6. Wdrożenie: `pnpm docker:up` (`scripts/docker-up.sh`): czyta wersje z `package.json` obu aplikacji, eksportuje `WEB_VERSION` i `ADMIN_VERSION`, robi `docker compose up -d --build` (dodatkowe argumenty idą dalej, np. `pnpm docker:up web`). Compose przekazuje je jako `APP_VERSION` (`${WEB_VERSION:-unknown}`).
- Scenariusze alternatywne i ograniczenia:
  - **Zmiana bez wydania** (refaktor): `pnpm changeset add --empty`, żeby `release:status` przestał się upominać.
  - **`release:status` nie widzi**: nowych plików przed `git add` (porównuje śledzone pliki z `master`), zmian tylko w `packages/*` (nie są wersjonowane) ani zmian już zacommitowanych na `master`. To przypomnienie, a nie gwarancja (ADR 006, „Konsekwencje”).
  - **Changeset tylko z pakietem** (np. samo `"@sano/core": minor`): przechodzi bez błędu, ale niczego nie wydaje, bo `packages/*` są w `ignore` w `.changeset/config.json`. Zmiana w `core`, `domain` albo `ui` wymaga changesetu dla aplikacji, na które wpływa.
  - **Changeset z aplikacją i pakietem w jednym pliku**: błąd w `release:status` i `release:version` (Changesets nie pozwala mieszać pakietów z `ignore` z wersjonowanymi). Dlatego zalecane jest `changeset add --minor @sano/web -m …`, które odrzuca nazwy z `packages/*`.
  - **Zwykłe `docker compose up --build`** (bez skryptu): `APP_VERSION` = `unknown`, więc etykieta obrazu mówi `unknown`. Sama aplikacja nadal pokazuje właściwą wersję, bo bierze ją z `package.json` w `next build`, a nie z argumentu Dockera.
  - **Niezgodność wersji w Dockerze**: gdy `APP_VERSION` jest inna niż `unknown` i różni się od `apps/<APP>/package.json`, build kończy się komunikatem „APP_VERSION=… nie zgadza się z apps/<APP>/package.json” (`Dockerfile`, etap `build`, po `next build`, żeby zmiana argumentu nie unieważniała cache buildu).
  - **Stara wersja w `pnpm dev`**: `next.config.ts` jest czytany raz, więc po `release:version` działający dev pokazuje starą wersję do restartu.
  - **Brak `APP_VERSION` w środowisku**: `APP_VERSION` w `app-version.ts` ma zapas `"dev"`; w praktyce `next.config.ts` zawsze ją ustawia (też w dev).
  - Changelog ma angielskie nagłówki („Minor Changes”) i skrót commita przed zdaniem: domyślny generator Changesets, przyjęte świadomie.
- Wynik: nowa `version` w `package.json` aplikacji, wpis w `CHANGELOG.md` (dziś oba na `0.1.0`: „Stan wyjściowy MVP…”), tag git, obraz z etykietami OCI `org.opencontainers.image.title=sano-<app>` i `org.opencontainers.image.version`.
- Gdzie widać wersję:

| Miejsce                    | Jak                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| Web, `/profil`, dół strony | „Sano v0.1.0”; dla czytnika ekranu „Sano wersja 0.1.0” (`sr-only` „wersja ”, „v” z `aria-hidden`) |
| Admin, górny pasek         | „Sano, panel admina v0.1.0”, ta sama technika                                                     |
| Obraz Dockera              | `docker inspect` → etykieta `org.opencontainers.image.version`                                    |
| `CHANGELOG.md` i tag git   | `apps/web/CHANGELOG.md`, `apps/admin/CHANGELOG.md`; `@sano/web@X.Y.Z`                             |

- Mapa funkcji na kod:

| Funkcja                                                                                      | Gdzie                                                                                                                                 |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Skrypty `changeset`, `release:status`, `release:version`, `release:tag`, `docker:up`         | `package.json` (root)                                                                                                                 |
| Konfiguracja: `baseBranch: master`, `ignore` pakietów, `privatePackages`, `format: prettier` | `.changeset/config.json`                                                                                                              |
| Wersja z `package.json` do kodu                                                              | `apps/{web,admin}/next.config.ts`: `readFileSync(package.json)` → `env: { APP_VERSION: version }` (wartość wstawiana w czasie buildu) |
| Odczyt w UI                                                                                  | `apps/{web,admin}/src/features/app-version/app-version.ts` (`APP_VERSION = process.env.APP_VERSION ?? "dev"`)                         |
| Wyświetlenie                                                                                 | `apps/web/src/app/profil/page.tsx`, `apps/admin/src/app/layout.tsx`                                                                   |
| Sprawdzenie zgodności i etykiety OCI                                                         | `Dockerfile` (`ARG APP_VERSION=unknown`, `RUN test …`, `LABEL`)                                                                       |
| Przekazanie wersji do buildu                                                                 | `docker-compose.yml` (`args.APP_VERSION`), `scripts/docker-up.sh`                                                                     |
| Zasady dla zespołu                                                                           | `docs/conventions.md#wersje-i-changelog`, `docs/decisions/006-app-versioning.md`                                                      |

## 5. Cykle życia (maszyny stanów)

### Produkt

```mermaid
stateDiagram-v2
  state "Szkic (DRAFT)" as DRAFT
  state "Opublikowany (PUBLISHED)" as PUBLISHED
  state "Archiwalny (ARCHIVED)" as ARCHIVED
  [*] --> DRAFT: create (Product.draft)
  DRAFT --> DRAFT: update
  DRAFT --> PUBLISHED: publish
  PUBLISHED --> ARCHIVED: archive
  DRAFT --> [*]: delete
```

| Operacja / widoczność                                       | Szkic         | Opublikowany                        | Archiwalny                                 |
| ----------------------------------------------------------- | ------------- | ----------------------------------- | ------------------------------------------ |
| Edycja treści (`isEditable`)                                | tak           | nie                                 | nie                                        |
| Usunięcie (`canBeDeleted`)                                  | tak           | nie                                 | nie                                        |
| Publikacja / archiwizacja                                   | publikacja    | archiwizacja                        | nic (bez powrotu)                          |
| Wybór w nowym wierszu przepisu (`isAvailableForNewRecipes`) | nie           | tak                                 | nie                                        |
| Zostaje w istniejącym przepisie                             | w swojej roli | tak                                 | tak, w swojej roli (`checkRecipeProducts`) |
| Kto widzi                                                   | admin         | admin; w web pośrednio w przepisach | admin; w web w przepisach, które go mają   |

Poprawka opublikowanego produktu = nowy produkt + archiwizacja starego (`docs/architecture.md`).

### Przepis

```mermaid
stateDiagram-v2
  state "Szkic (DRAFT)" as DRAFT
  state "Opublikowany (PUBLISHED)" as PUBLISHED
  state "Archiwalny (ARCHIVED)" as ARCHIVED
  [*] --> DRAFT: create (Recipe.draft)
  DRAFT --> DRAFT: update (może być niepełny)
  DRAFT --> PUBLISHED: publish (pełny, produkty opublikowane)
  PUBLISHED --> PUBLISHED: update (musi zostać pełny)
  PUBLISHED --> ARCHIVED: archive
  DRAFT --> [*]: delete
```

| Operacja / widoczność                      | Szkic           | Opublikowany               | Archiwalny                        |
| ------------------------------------------ | --------------- | -------------------------- | --------------------------------- |
| Edycja (`isEditable`)                      | tak             | tak                        | nie                               |
| Usunięcie                                  | tak             | nie                        | nie                               |
| Na listach w web (`isListedInApp`)         | nie             | tak                        | nie                               |
| Ekran `/przepisy/<id>` (`isViewableInApp`) | nie (not-found) | tak                        | tak (stare plany dni)             |
| Wybór do posiłku (`DayPlan.chooseRecipe`)  | nie             | tak, tylko z grupy posiłku | nie, ale zostaje w zapisanym dniu |
| Kto widzi                                  | admin           | admin, web                 | admin, web pod adresem            |

### Posiłek w planie dnia

```mermaid
stateDiagram-v2
  [*] --> PLANNED: fromTemplate
  PLANNED --> EATEN: Zjedzony (z przepisem, dziś lub wstecz)
  PLANNED --> SKIPPED: Pomiń
  EATEN --> PLANNED: drugi klik Zjedzony (cofnięcie)
  SKIPPED --> PLANNED: drugi klik Pomiń albo chooseRecipe
  EATEN --> SKIPPED: Pomiń (wprost)
  SKIPPED --> EATEN: Zjedzony (wprost, z przepisem, dziś lub wstecz)
```

| Operacja / skutek           | Zaplanowany (PLANNED)      | Zjedzony (EATEN)                  | Pominięty (SKIPPED)                  |
| --------------------------- | -------------------------- | --------------------------------- | ------------------------------------ |
| Wlicza się do „zaplanowane” | tak                        | tak                               | nie                                  |
| Wlicza się do „spożyte”     | nie                        | tak                               | nie                                  |
| Wybór / zmiana przepisu     | tak, stan bez zmian        | tak, zostaje zjedzony             | tak, wraca do zaplanowanego          |
| Wygląd karty                | rozwinięta, makro widoczne | plakietka, makro w `<details>`    | plakietka, przekreślony, `<details>` |
| Bez przepisu                | „Pomiń” dostępne           | niemożliwe (niezmiennik `create`) | „Pomiń” jako przełącznik             |

Kod: `packages/domain/src/meal-planning/day-plan.ts` (`changeMealState`, `chooseRecipe`, `canMarkEatenOn`, `create`, `restore`). Odczyt z bazy (`DayPlan.restore`) zamienia zjedzony posiłek bez przepisu (przepis odpięty `SetNull` albo ręczny wpis) na zaplanowany, żeby jeden zły wiersz nie blokował zmian w całym dniu. Do bazy poprawka trafia przy następnym zapisie dnia, więc kolumna `MealSlot.state` nie jest źródłem prawdy dla posiłku bez przepisu (ADR 005, „Konsekwencje”).

## 6. Przeliczanie porcji i makro

### Algorytm (`scaleRecipe`, `packages/domain/src/recipes/portion-calculator.ts`)

1. `ratio = porcje_docelowe / porcje_bazowe` (`Servings.ratioTo`).
2. Dla każdego składnika i każdego jego zamiennika liczymy `gramy = gramy_bazowe × ratio` (`Grams.multiply`).
3. Miara domowa: `ilość_miar = gramy / waga_miary_produktu` (bez zaokrągleń).
4. Makro wiersza: `wartość_na_100g × gramy / 100` (`Nutrition.forAmount`).
5. `totalNutrition` to suma makro **tylko składników**. Zamienniki są przeliczane, ale do sumy nie wchodzą.
6. `nutritionPerServing = totalNutrition / porcje_docelowe`.

Makro posiłku w planie dnia to `scaleRecipe(przepis, MEAL_SERVINGS).totalNutrition`, czyli zawsze 1 porcja (`summarizeDay`, `packages/domain/src/meal-planning/day-summary.ts`). Suma dnia: `planned` bez pominiętych, `eaten` tylko zjedzone. Liczba porcji z ekranu przepisu (`?porcje=N`) służy tylko do policzenia, ile składników przygotować, i nie trafia do planu.

### Przykład z seeda: „Bulgur z indykiem i cukinią” (bazowo 2 porcje) → 3 porcje

`ratio = 3 / 2 = 1,5`. Dane produktów na 100 g: `packages/db/prisma/seed.ts`.

| Wiersz                              | Gramy bazowe | Gramy dla 3 porcji | Miara (waga)   | Ilość miar (surowa) | Na ekranie             | kcal                  | B         | T         | W          |
| ----------------------------------- | ------------ | ------------------ | -------------- | ------------------- | ---------------------- | --------------------- | --------- | --------- | ---------- |
| Filet z indyka (104 / 23 / 1,2 / 0) | 300          | 450                | brak           | –                   | „450 g”                | 468                   | 103,5     | 5,4       | 0          |
| Kasza bulgur (342 / 12 / 1,3 / 76)  | 120          | 180                | szklanka 180 g | 1,0                 | „1 x szklanka (180 g)” | 615,6                 | 21,6      | 2,34      | 136,8      |
| Cukinia (17 / 1,2 / 0,3 / 3,1)      | 300          | 450                | sztuka 300 g   | 1,5                 | „1,5 x sztuka (450 g)” | 76,5                  | 5,4       | 1,35      | 13,95      |
| Oliwa z oliwek (884 / 0 / 100 / 0)  | 10           | 15                 | łyżeczka 5 g   | 3,0                 | „3 x łyżeczka (15 g)”  | 132,6                 | 0         | 15        | 0          |
| ↳ zamiennik: Olej rzepakowy         | 10           | 15                 | łyżeczka 5 g   | 3,0                 | „3 x łyżeczka (15 g)”  | (nie wchodzi do sumy) |           |           |            |
| **Suma (3 porcje)**                 |              |                    |                |                     |                        | **1292,7**            | **130,5** | **24,09** | **150,75** |
| **Na 1 porcję**                     |              |                    |                |                     |                        | 430,9                 | 43,5      | 8,03      | 50,25      |

Na ekranie po zaokrągleniu (`formatKcal`, `formatMacro`: liczby całkowite, Intl pl-PL):

- strona przepisu, makro na porcję: **431 kcal, B 44 g, T 8 g, W 50 g**. Makro na porcję jest takie samo dla 2 i 3 porcji, bo i suma, i dzielnik rosną o ten sam mnożnik;
- przy bazowych 2 porcjach kasza ma 120 g, czyli 0,667 szklanki, a ekran pokaże „0,5 x szklanka (120 g)”. `formatMeasure` zaokrągla do 0,5 i nie schodzi poniżej 0,5. Gramy w nawiasie są zawsze dokładne. To świadomy kompromis zapisany w `tasks/todo.md`, sekcja „Ryzyka” zadania „szczegóły przepisu”.

### Ten sam przepis w planie dnia (1 porcja)

Karta posiłku zawsze liczy 1 porcję, więc `ratio = 1 / 2 = 0,5` (link z karty: `/przepisy/<id>?porcje=1`):

| Wiersz                      | Gramy | Na ekranie przepisu     | kcal        | B        | T        | W         |
| --------------------------- | ----- | ----------------------- | ----------- | -------- | -------- | --------- |
| Filet z indyka              | 150   | „150 g”                 | 156         | 34,5     | 1,8      | 0         |
| Kasza bulgur                | 60    | „0,5 x szklanka (60 g)” | 205,2       | 7,2      | 0,78     | 45,6      |
| Cukinia                     | 150   | „0,5 x sztuka (150 g)”  | 25,5        | 1,8      | 0,45     | 4,65      |
| Oliwa z oliwek              | 5     | „1 x łyżeczka (5 g)”    | 44,2        | 0        | 5        | 0         |
| ↳ zamiennik: Olej rzepakowy | 5     | „1 x łyżeczka (5 g)”    | (poza sumą) |          |          |           |
| **Posiłek (1 porcja)**      |       |                         | **430,9**   | **43,5** | **8,03** | **50,25** |

- Karta posiłku: **431 kcal** w linii z nazwą, pod spodem `MacroFacts`: Białko 44 g, Tłuszcze 8 g, Węgle 50 g.
- Bulgur jako jedyny przepis dnia, cel 2000 kcal, posiłek zaplanowany: `plannedVsGoal = compareWithKcalGoal(430,9; 2000)` → `UNDER`, różnica −1569,1, `ratio` 0,215. Podsumowanie: „0 kcal spożyte”, „cel 2000 kcal”, „Zaplanowane 431 kcal. Zostało 1569 kcal do celu (21%).” (procent w dół, `formatPercent(…, "floor")`).
- Po kliknięciu „Zjedzony”: `eaten` = 430,9, więc „431 kcal spożyte”, a wiersz „Spożyte” w tabeli makro: 431 kcal, 44 g, 8 g, 50 g. Zaplanowane bez zmian, bo zjedzony też jest zaplanowany.
- Po kliknięciu „Pomiń”: oba wiersze 0 kcal, komunikat „Zostało 2000 kcal do celu (0%).”.

### Gdzie są zaokrąglenia i dlaczego tylko w `@sano/core/format`

- Domena i use case'y zwracają surowe liczby (DTO: „bez zaokrągleń”, `packages/core/src/application/meal-planning/dto.ts`).
- Zaokrągla wyłącznie `packages/core/src/presentation/format.ts`, dostępny jako `@sano/core/format`, bezpieczny także w kliencie:
  - `formatGrams`, `formatKcal` i `formatMacro`: do liczby całkowitej;
  - `formatMacroPrecise`: do 0,1;
  - `formatMeasure`: do 0,5, minimum 0,5;
  - `formatPercent`: z kierunkiem zaokrąglenia.
- Dlaczego tak:
  1. Błąd się nie kumuluje. Suma zaokrąglonych wierszy różniłaby się od zaokrąglonej sumy.
  2. Web i admin wyświetlają to samo, bo mają jedno źródło formatowania.
  3. Reguła domeny może świadomie odwzorować zaokrąglenie ekranu. `KCAL_GOAL_TOLERANCE = 0,5` (`kcal-goal.ts`) sprawia, że 1999,5 kcal to „cel osiągnięty”, a nie „2000 kcal” i „zostało 1 kcal”.

## 7. Walidacje i reguły

Zasada warstw:

- zod w use case'ie sprawdza kształt i zakres pojedynczych pól, żeby błąd trafił do konkretnego pola;
- domena (`invariant` → `DomainError`) sprawdza niezmienniki agregatu i jest ostatnią linią obrony;
- reguły zależne od bazy sprawdza use case przez repozytorium (unikalność nazw, istnienie grup) albo funkcja domeny z danymi z katalogu (`checkRecipeProducts`).

Niektóre reguły są celowo powtórzone w zod i w domenie (komentarze w `recipe-input.ts`, `product-input.ts`, `profile-input.ts`).

| Obiekt / pole                                               | Reguła                                                                                         | Komunikat (przykład)                                                                                                      | Typ                                                                | Miejsce w kodzie                                                               |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Product.name                                                | 1–100 znaków, unikalna bez wielkości liter                                                     | „Podaj nazwę produktu”, „Produkt „X” już istnieje”                                                                        | blokada                                                            | `product-input.ts`, `Product` `validDetails`, `save-product.ts#assertNameFree` |
| Product kcal / makro na 100 g                               | kcal ≤ 900, każde makro ≤ 100, suma makro ≤ 100                                                | „Kalorie na 100 g nie mogą przekroczyć 900”, „Suma białka, tłuszczów i węglowodanów nie może przekroczyć 100 g na 100 g”  | blokada                                                            | `product.ts#assertPlausiblePer100g`                                            |
| Product.measures                                            | waga > 0, miara ze słownika raz, unikalne id                                                   | „Miara „X” musi mieć dodatnią wagę”, „Miara „X” jest podana dwa razy”                                                     | blokada                                                            | `product.ts#validMeasures`, `product-input.ts`                                 |
| Product.status                                              | edycja tylko szkicu, przejścia tylko do przodu                                                 | „Nie można edytować produktu „X”: nie jest szkicem”                                                                       | blokada                                                            | `Product.update/publish/archive`                                               |
| MeasureUnit.name                                            | 1–50 znaków, unikalna; usunięcie tylko nieużywanej                                             | „Nie można usunąć miary „X”: używa jej 2 produkty”                                                                        | blokada                                                            | `measure-unit.ts`, `measure-units.ts`                                          |
| RecipeGroup.name                                            | 1–50 znaków, unikalna                                                                          | „Grupa „X” już istnieje”                                                                                                  | blokada                                                            | `recipe-group.ts`, `recipe-groups.ts`                                          |
| RecipeGroup usunięcie                                       | żaden przepis bez grupy, żaden szablon profilu jej nie używa                                   | „Nie można usunąć grupy „X”: …”                                                                                           | blokada                                                            | `PrismaRecipeGroupRepository.deleteIfUnused`, `DeleteRecipeGroup`              |
| Recipe.name                                                 | 1–100 znaków (bez unikalności)                                                                 | „Nazwa przepisu nie może być pusta”                                                                                       | blokada                                                            | `recipe.ts#validDetails`                                                       |
| Recipe.groupIds                                             | ≥ 1, bez powtórzeń, istnieją w bazie                                                           | „Przepis musi należeć do co najmniej jednej grupy”, „Wybrana grupa nie istnieje (mogła zostać usunięta). Odśwież stronę.” | blokada                                                            | `recipe.ts`, `save-recipe.ts#assertGroupsExist`                                |
| Recipe czasy                                                | całkowite 0–1440, łączny ≥ przygotowania                                                       | „Czas łączny nie może być krótszy niż czas przygotowania”                                                                 | blokada                                                            | `recipe.ts#assertMinutes`, `recipe-input.ts`                                   |
| Recipe.baseServings                                         | całkowite 1–20                                                                                 | „Porcje: od 1 do 20”                                                                                                      | blokada                                                            | `recipe-input.ts`, `Servings.of`                                               |
| Recipe kroki / wskazówki                                    | niepuste, ≤ 1000 znaków, ≤ 30 wierszy                                                          | „Krok 2 nie może być pusty”                                                                                               | blokada                                                            | `recipe.ts#nonEmptyLines`, `recipe-input.ts`                                   |
| Składnik                                                    | gramy > 0 (≤ 10 000), produkt raz w przepisie, ≤ 50 składników                                 | „Składnik 3: ten sam produkt nie może wystąpić w przepisie dwa razy”                                                      | blokada                                                            | `recipe.ts#validIngredients`, `recipe-input.ts`                                |
| Zamiennik                                                   | gramy > 0, inny niż składnik, raz przy składniku, ≤ 10                                         | „Składnik 1, zamiennik 1: składnik nie może być zamiennikiem samego siebie”                                               | blokada                                                            | `recipe.ts#validIngredients`                                                   |
| Pole listy `required` (`Select`, `MultiSelect`, `Combobox`) | wartość wybrana przed wysyłką                                                                  | domyślnie „Wybierz pozycję” (bez kropki); własne: „Wybierz co najmniej jedną grupę”, „Wybierz produkt” (demo)             | blokada w przeglądarce (z JS po hydratacji); serwer i tak waliduje | `packages/ui/src/select/use-required.ts`                                       |
| Miara produktu (wiersz bez miary)                           | `unitId` to uuid                                                                               | „Wybierz miarę”                                                                                                           | blokada                                                            | `packages/core/src/application/catalog/product-input.ts`                       |
| Produkt w przepisie                                         | nowy wiersz tylko z opublikowanym produktem; miara z tego produktu                             | „Produkt „X” jest zarchiwizowany: nie można go dodać do przepisu”                                                         | blokada                                                            | `recipe-products.ts#checkRecipeProducts`                                       |
| Publikacja przepisu                                         | ≥ 1 składnik, ≥ 1 krok, wszystkie produkty opublikowane                                        | „Nie można opublikować przepisu „X”: …”                                                                                   | blokada                                                            | `recipe.ts#publicationIssues`, `recipe-products.ts#recipePublicationIssues`    |
| Profile.name                                                | 1–40 znaków, unikalna bez wielkości liter                                                      | „Profil „X” już istnieje”                                                                                                 | blokada                                                            | `profile.ts`, `profiles.ts#assertNameFree`                                     |
| Profile.dailyKcalGoal                                       | całkowite 800–6000                                                                             | „Cel kcal: od 800 do 6000”                                                                                                | blokada                                                            | `profile-input.ts`, `profile.ts`                                               |
| Szablon posiłków                                            | 1–8 posiłków, nazwa 1–40, grupa wymagana i istniejąca                                          | „Posiłek 2: wybierz grupę przepisów”                                                                                      | blokada                                                            | `profile.ts#validDetails`, `profiles.ts#assertGroupsExist`                     |
| MealTime                                                    | ANY bez godzin, AT z godziną, RANGE z od < do, 0:00–23:59                                      | „Koniec przedziału musi być później niż początek”                                                                         | blokada                                                            | `meal-time.ts`, `profile-input.ts`                                             |
| DayPlan                                                     | data RRRR-MM-DD, 1–8 posiłków, pozycje 1..N, znany stan                                        | „Posiłki muszą mieć kolejne pozycje od 1”                                                                                 | blokada                                                            | `day-plan.ts#create`                                                           |
| Data planu                                                  | 1900-01-01 … 2999-12-31                                                                        | „Data poza zakresem planu”                                                                                                | blokada                                                            | `calendar.ts#isPlanDate`, `day-plan.ts` (core) `planDate`                      |
| Wybór przepisu                                              | opublikowany i z grupy posiłku                                                                 | „Przepisu „X” nie można wybrać: nie należy do grupy posiłku „Y””                                                          | blokada                                                            | `DayPlan.chooseRecipe`                                                         |
| Stan posiłku: wejście                                       | `state` i `from` z `MEAL_STATES`, `position` 1–8                                               | „Nie udało się zapisać zmiany. Odśwież stronę.”                                                                           | blokada                                                            | `changeMealStateInput`, `actions.ts#planActionError`                           |
| Stan posiłku: zjedzony                                      | EATEN tylko z przepisem i tylko dziś albo wstecz                                               | „Posiłek z przyszłego dnia nie może być jeszcze zjedzony”, „Najpierw wybierz przepis, potem oznacz „X” jako zjedzony”     | blokada                                                            | `DayPlan.changeMealState`, `canMarkEatenOn`                                    |
| DayPlan: niezmiennik stanu                                  | zjedzony posiłek musi mieć przepis (przy zapisie); odczyt zamienia taki posiłek na zaplanowany | „Posiłek „X” bez przepisu nie może być zjedzony”                                                                          | blokada (zapis), naprawa (odczyt)                                  | `DayPlan.create`, `DayPlan.restore`                                            |
| Stan posiłku: równoległa zmiana                             | stan w bazie równy `from` albo docelowemu                                                      | „Stan posiłku zmienił się w innej karcie. Odśwież stronę.”                                                                | blokada                                                            | `ChangeMealState.execute`                                                      |
| Porcje posiłku w planie                                     | brak: zawsze 1 porcja (`MEAL_SERVINGS`)                                                        | –                                                                                                                         | –                                                                  | `day-summary.ts`                                                               |
| Ustawienia                                                  | całkowite 0–100%                                                                               | „Próg: od 0 do 100%”                                                                                                      | blokada                                                            | `settings-use-cases.ts`, `AppSettings.of`                                      |
| Równoległy zapis                                            | wersja / status niezmienione od odczytu                                                        | „… zmienił się w międzyczasie … Odśwież stronę.”                                                                          | blokada                                                            | repozytoria Prisma, `ConflictError`                                            |

### Ostrzeżenia kcal (nie blokują zapisu)

| Ostrzeżenie | Funkcja domeny                                         | Wzór                                                                              | Próg (ustawienie, domyślnie) | Minimalna różnica               | Gdzie widać                           |
| ----------- | ------------------------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------- | ------------------------------- | ------------------------------------- |
| Produkt     | `checkKcalConsistency` (`catalog/kcal-consistency.ts`) | `oczekiwane = 4·B + 9·T + 4·W`, `odchylenie =                                     | kcal − oczekiwane            | / oczekiwane`. Zgodne, gdy `    | różnica                               | < 10`**lub**`odchylenie ≤ próg`            | `productKcalTolerancePercent`, 15%                                                                                      | `MIN_KCAL_DIFFERENCE = 10` kcal | Formularz produktu, na żywo (`previewProductKcal`), oraz widok do odczytu z zapisanych wartości: „Sprawdź kalorie: nie zgadzają się z makroskładnikami.” Podgląd milczy przy niepełnych polach, wartościach ponad limity zapisu i niepoprawnym progu |
| Zamiennik   | `checkSubstituteKcal` (`recipes/substitute-kcal.ts`)   | kcal zamiennika dla jego gramów vs kcal składnika dla jego gramów. Podobne, gdy ` | różnica                      | < 10`**lub**`odchylenie ≤ próg` | `substituteKcalTolerancePercent`, 10% | `MIN_SUBSTITUTE_KCAL_DIFFERENCE = 10` kcal | Formularz przepisu, na żywo: „Inna kaloryczność niż składnik: zamiennik X kcal, składnik Y kcal (różnica Z%, próg P%).” |

Przykłady z seeda:

- Szpinak: 23 kcal, a z makro wychodzi 29,6. Odchylenie to 22%, ale różnica −6,6 kcal jest mniejsza niż 10, więc brak ostrzeżenia.
- Kasza bulgur: 342 kcal vs 363,7. Odchylenie 6%, czyli poniżej 15%, więc brak ostrzeżenia.
- Jajecznica, zamiennik pieczywa: chleb pełnoziarnisty 70 g ma 172,9 kcal, a chleb bezglutenowy 60 g ma 156 kcal. Różnica wynosi −16,9 kcal, odchylenie 9,8%. Przy progu 10% brak ostrzeżenia. Przy progu 9% ostrzeżenie pokaże „różnica 10 %”, bo `formatPercent` zaokrągla do całości.

## 8. Model danych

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

Agregaty (granice spójności) i ich mapowanie:

| Agregat (domena)             | Tabele                                                                    | Zapis                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Product`                    | `Product`, `HouseholdMeasure`                                             | Transakcja. Miary po id (`upsert`), bo przepisy wskazują `measureId`                                                                          |
| `MeasureUnit`, `RecipeGroup` | `MeasureUnit`, `RecipeGroup`                                              | Pojedyncze wiersze. Usunięcie grupy w transakcji z `FOR UPDATE`                                                                               |
| `Recipe`                     | `Recipe`, `RecipeGroupMember`, `RecipeIngredient`, `IngredientSubstitute` | Transakcja, dzieci zastępowane w całości                                                                                                      |
| `Profile`                    | `Profile`, `ProfileMeal`                                                  | Szablon zastępowany w całości, wersja = `updatedAt`                                                                                           |
| `DayPlan`                    | `DayPlan`, `MealSlot`                                                     | Utworzenie albo aktualizacja posiłków po id z kontrolą wersji. Zapisywane pola posiłku: `recipeId`, `state` (bez porcji, posiłek to 1 porcja) |
| `AppSettings`                | `AppSetting` (klucz–wartość)                                              | Upsert kluczy w transakcji. Brak wiersza = wartość domyślna z kodu, więc nowe ustawienie nie wymaga migracji                                  |

Zapis przepisu (`PrismaRecipeRepository.save`):

1. Jedna `$transaction`.
2. Nowy przepis: `create`. Zmiana: `updateMany where { id, status: expected.status, updatedAt: expected.version }`. Jeśli `count === 0`, rzucany jest `ConflictError` („Przepis zmienił się w międzyczasie…”). To optymistyczna kontrola współbieżności na znaczniku `updatedAt`.
3. `deleteMany` + `createMany` grup.
4. `deleteMany` składników (zamienniki usuwa kaskada) i ponowne `create` składników z zagnieżdżonymi zamiennikami. „Usuń i wstaw” omija `@@unique([recipeId, productId])` przy zamianie produktów między wierszami. Jest bezpieczne, bo nic spoza przepisu nie wskazuje na id składników (plan dnia wskazuje przepis).
5. Błąd FK (`P2003`, np. produkt usunięty w międzyczasie) jest zamieniany na `ConflictError`.

Zmiana statusu (`changeStatus`) to `updateMany where { id, status: from }`. Zmienia też `updatedAt`, więc formularz otwarty przed publikacją dostanie konflikt przy zapisie.

Inne ważne decyzje w schemacie (`packages/db/prisma/schema.prisma`):

- `RecipeIngredient.productId` i `IngredientSubstitute.productId`: `onDelete: Restrict`. Produktu użytego w przepisie nie da się usunąć.
- `MealSlot.recipeId` i `MealSlot.groupId`: `SetNull`. Zapisany dzień nie blokuje słownika.
- `ProfileMeal.groupId`: `Restrict`. Szablon blokuje usunięcie grupy.
- `MealSlot` nie ma kolumny porcji: usunęła ją migracja `20261202120000_drop_meal_slot_servings` (`ALTER TABLE "MealSlot" DROP COLUMN "servings"`). Zapisane wcześniej dni z porcjami > 1 liczą się od tej migracji jako 1 porcja, także w „spożyte” (ADR 005, „Konsekwencje”: przed `migrate deploy` z prawdziwymi danymi `pg_dump`).
- `DayPlan @@unique([profileId, date])`. Drugi `create` tego samego dnia daje `P2002`, który zamienia się w `ConflictError` i jedno ponowienie w `changeDay`.

## 9. Przepływ żądania od kliknięcia do bazy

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

## 10. Wymagania niefunkcjonalne

| Wymaganie                                   | Jak zrealizowane w kodzie                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile-first                                | Web: kolumna `max-w-md`, dolny pasek zakładek z marginesem `safe-area-inset-bottom` (`apps/web/src/app/layout.tsx`), cele dotyku ≥ 44 px (`Button` `md` / `icon` / `fill`; `fill` dzieli wiersz po równo, żeby „Zmień / Pomiń / Zjedzony” z ikonami zmieściły się w 390 px), pasek tygodnia z komórkami ≥ 44 px przy 360 px. Admin: desktop-first, gęstszy                                                                                                                                                             |
| PWA i offline                               | (planowane) Brak manifestu i service workera (`apps/web/public` jest pusty). ADR 002 wymaga HTTPS przez reverse proxy                                                                                                                                                                                                                                                                                                                                                                                                  |
| Działanie bez JS                            | Licznik porcji przepisu to linki, wyszukiwarki to formularze GET (`next/form`), wybór dnia i stany posiłku to `<form action>` (przycisk wysyła `name="state"` z wartością docelową), zamienniki to natywny `<details>`                                                                                                                                                                                                                                                                                                 |
| Dostęp do bazy tylko na serwerze            | `@sano/core`, `/web` i `/admin` mają `import "server-only"`. W kliencie dostępne są tylko `@sano/core/format` i `@sano/core/preview`. Aplikacje nie importują `@sano/db` (ESLint)                                                                                                                                                                                                                                                                                                                                      |
| Cache Components, Suspense i `connection()` | `cacheComponents: true` w `apps/*/next.config.ts`. Komponenty czytające bazę są w `<Suspense>` ze szkieletem (`role="status"`, „Wczytywanie…”) i wołają `await connection()` bezpośrednio albo przez `loadCurrentProfile` / `loadRecipe`. Dzięki temu `next build` nie łączy się z bazą, a repozytoria są leniwe (`sharedRepositories`). `params` i `searchParams` są czytane wewnątrz Suspense                                                                                                                        |
| Wdrożenie                                   | `docker-compose.yml`: `postgres:18-alpine` (port tylko `127.0.0.1:7432`), jednorazowy `migrate` (`prisma migrate deploy`), `web` (7410) i `admin` (7411) startują po `service_completed_successfully`. Jeden `Dockerfile` z argumentem `APP`. `APP_TIME_ZONE` domyślnie `Europe/Warsaw`                                                                                                                                                                                                                                |
| Wersjonowanie i identyfikacja wdrożenia     | Osobna wersja SemVer na aplikację (Changesets, ADR 006), wersja wpisana do kodu w czasie buildu (`env.APP_VERSION`), widoczna w UI i w etykiecie obrazu; Dockerfile przerywa build przy niezgodności z `package.json`. Szczegóły i ograniczenia: UC-D1                                                                                                                                                                                                                                                                 |
| Bezpieczeństwo                              | Tylko VPN (ADR 002). Ciasteczka `httpOnly`, `SameSite=Lax`, bez `secure` (HTTP w VPN). Reguły w domenie, bo Server Actions to publiczne endpointy                                                                                                                                                                                                                                                                                                                                                                      |
| Współbieżność                               | Optymistyczna kontrola wersji (`updatedAt`) albo statusu w repozytoriach. Jedno automatyczne ponowienie dla zmian bezwzględnych w planie dnia                                                                                                                                                                                                                                                                                                                                                                          |
| Strefa czasu                                | „Dziś” z portu `Clock` (`zonedClock`, `packages/core/src/application/meal-planning/clock.ts`), a nie z `new Date()` w use case'ach                                                                                                                                                                                                                                                                                                                                                                                     |
| Dev z innego hosta                          | `scripts/dev-origins.ts#devOrigins` daje `allowedDevOrigins` obu aplikacjom: `127.0.0.1`, adresy IPv4 interfejsów, nazwę hosta (też `.local`) i nazwę MagicDNS z Tailscale (`tailscale status --json`, limit 1 s). Bez tego `next dev` 16 blokuje zasoby deweloperskie dla hostów innych niż `localhost` i komponenty klienckie się nie hydratują (admin nie miał tej listy). W produkcji lista pusta, `tailscale` nie jest wołany. `next.config.ts` importuje plik z rozszerzeniem `.ts` (Node 24 ładuje go natywnie) |
| Testy                                       | Brak testów automatycznych w MVP (ADR 001, `docs/conventions.md`). Weryfikacja skryptami `.mts` w scratchpadzie i przez Playwright. Po MVP: Vitest, zaczynając od `packages/domain`                                                                                                                                                                                                                                                                                                                                    |
| Granice modułów                             | ESLint w aplikacjach (`no-restricted-imports`, `no-restricted-syntax` dla `import()`), pole `exports` w pakiecie core, typy fasad (`WebCore` nie ma operacji admina). Lint kierunku zależności wewnątrz core i domain jest (planowany) (`tasks/todo.md`)                                                                                                                                                                                                                                                               |
| Komponenty klienckie i lint UI              | `@sano/ui/select` (`Select`, `MultiSelect`, `Combobox`) ma `"use client"` (stan listy), więc jest osobnym wejściem; `normalize.ts` to zwykły moduł (bez `"use client"`, wołalny z serwera); główne `@sano/ui` zostaje bez stanu. `pnpm lint` obejmuje teraz `packages/ui` (`packages/ui/eslint.config.mjs`, skrypt `lint`). Refy tworzy komponent i podaje do `useListbox`, który ich nie zwraca (reguła `react-hooks/refs`)                                                                                           |
| Dostępność i język                          | UI po polsku, `<main id={MAIN_CONTENT_ID}>`, `SkipLink`, `aria-current`, `<output>` dla liczby porcji na ekranie przepisu, nazwy przycisków z kontekstem („Śniadanie: zjedzony”, „Śniadanie: zmień przepis”), przełączniki stanu z `aria-pressed`, zablokowany „Zjedzony” z `aria-disabled` i jedną podpowiedzią na dzień (`aria-describedby`), tabela makro dnia z `th scope`, pasek celu `aria-hidden` (liczby są w tekście), pominięty posiłek w kolorze `muted` bez `opacity` (kontrast ≥ 4,5:1)                   |

## 11. Pytania techniczne z odpowiedziami

1. **Dlaczego DDD w tak małej aplikacji?**
   Bo najważniejsza wartość aplikacji to reguły, a nie ekrany: przeliczanie porcji, cykle życia, „przepis tylko z grupy posiłku”, „zjedzony tylko dziś i wstecz”. Domena jest czystym TypeScriptem bez Next i Prisma (`packages/domain`), więc reguły są w jednym miejscu, działają w obu aplikacjach i w przeglądarce (`@sano/core/preview`), a testy po MVP nie będą potrzebowały bazy. Koszt (porty, mappery, fasady) jest umiarkowany, bo użyłem jawnych fabryk zamiast kontenera DI (ADR 004, „Rozważane alternatywy”).

2. **Jak działa przeliczanie porcji?**
   `scaleRecipe` w `packages/domain/src/recipes/portion-calculator.ts`. Najpierw mnożnik `porcje / porcje_bazowe`, potem gramy każdego składnika i zamiennika razy mnożnik, makro z wartości na 100 g, suma tylko ze składników i podział przez porcje. Źródłem prawdy są gramy, a miara domowa to tylko prezentacja. Przykład liczbowy jest w sekcji 6.

3. **Gdzie jest walidacja i dlaczego w domenie, a nie w formularzu?**
   Na trzech poziomach. Formularz ma `noValidate`, więc komunikaty przychodzą tylko z serwera. Zod w use case'ie sprawdza kształt i zakres, żeby błąd trafił do pola. Domena przez `invariant` w fabrykach `create` sprawdza niezmienniki. Server Action to publiczny `POST`, więc walidacja w UI niczego nie gwarantuje. Przykład: reguła grupy posiłku jest w `DayPlan.chooseRecipe`, bo spreparowane żądanie ominęłoby listę na ekranie (`tasks/lessons.md`, sekcja UI).

4. **Jak radzisz sobie z równoległą edycją?**
   Optymistycznie. Agregat ma `version` (z `updatedAt`), a repozytorium robi `updateMany where { id, updatedAt: version }` i przy `count === 0` rzuca `ConflictError` z prośbą o odświeżenie (`prisma-recipe-repository.ts`, `prisma-day-plan-repository.ts`, `prisma-profile-repository.ts`). Produkt i zmiany statusu sprawdzają status, żeby równoległy zapis nie cofnął publikacji. Plan dnia ponawia konflikt raz (`changeDay`), bo jego zmiany są bezwzględne („przepis X”, „stan EATEN”), a nie przyrostowe. Zmiana stanu posiłku dodatkowo odsyła stan z ekranu (`from`): jeśli w bazie jest inny niż widoczny i niż docelowy, użytkownik dostaje „odśwież”, bo inaczej przełącznik z nieaktualnej karty mógłby cofnąć cudzą zmianę (`ChangeMealState`).

5. **Dlaczego bez testów?**
   To świadoma decyzja MVP (ADR 001): priorytetem było szybkie sprawdzenie przepływu z użytkownikiem. Zamiast testów każdy krok przechodził weryfikację skryptami (np. `meal-state-domain.mts` 33/33 w `tasks/todo.md`) i przez Playwright na 390 px. Domena jest czysta, więc pierwsze testy w Vitest (przykłady liczbowe przeliczeń) dojdą bez przebudowy. `docs/architecture.md` („Miejsca wrażliwe”) mówi wprost, że zmiany przeliczeń wymagają testów.

6. **Dlaczego Server Actions, a nie REST API?**
   Jeden stack i jeden proces na aplikację, wspólne typy od bazy do UI, brak drugiej warstwy autoryzacji (ADR 001, ADR 004). Kosztem jest brak publicznego API dla przyszłej aplikacji natywnej. Wtedy Route Handlers wołałyby te same fasady.

7. **Po co dwie fasady (`getWebCore`, `getAdminCore`)?**
   Żeby granica między aplikacjami była w typach, a nie w dyscyplinie. `WebCore` nie ma `deleteProduct` ani `publishRecipe`, nie ładuje ich kodu, a próbę importu fasady admina zatrzymuje ESLint (ADR 004). Fasada web ma zapis tylko w planowaniu i profilach (ADR 005).

8. **Dlaczego dzień planu nie jest w adresie?**
   To decyzja użytkownika (ADR 005 pkt 4). Wybrany dzień jest w ciasteczku sesyjnym `data@dzieńWyboru`. `ResolveDay` uznaje go tylko w dniu wyboru, bo na telefonie ciasteczko sesyjne żyje tygodniami i aplikacja otwierałaby się na „wczoraj”. Żeby zmiana nie trafiła w inny dzień niż widoczny, formularze odsyłają `PlanContext` (`apps/web/src/features/day-plan/plan-context.tsx`).

9. **Kiedy powstaje plan dnia w bazie?**
   Przy pierwszej zmianie, a nie przy odczycie. `GetDayPlan` zwraca podgląd z szablonu (`DayPlan.fromTemplate`, `saved: false`). Pierwszy `chooseRecipe` albo `changeState` (np. „Pomiń” w pustym dniu) zapisuje dzień z posiłkami. Jeśli szablon zmienił się od wyświetlenia, zmiana jest odrzucana, bo „posiłek 2” mógłby być już czymś innym.

10. **Co się dzieje z zapisanymi dniami po zmianie szablonu albo usunięciu grupy?**
    Nic się nie przepisuje. `MealSlot` ma kopię nazwy, pory i grupy. Usunięcie grupy zostawia w dniu `groupId = null` (`SetNull`), a taki posiłek nie przyjmie nowego przepisu. Usunięcia grupy używanej w szablonie blokuje `deleteIfUnused`.

11. **Dlaczego opublikowanego produktu nie da się edytować, a przepis tak?**
    Produkt jest współdzielony przez wiele przepisów i planów. Cicha zmiana makro zmieniłaby wszystko wstecz, więc poprawka to nowy produkt i archiwizacja starego. Przepis to treść, którą często się poprawia. Musi tylko pozostać pełny (`Recipe.create` → `assertPublishable`). Kompromis: edycja opublikowanego przepisu zmienia kcal zapisanych dni (ADR 005).

12. **Po co `restore` obok `create`?**
    `create` sprawdza pełne reguły zapisu. `restore` (odczyt z bazy) sprawdza tylko to, bez czego obiekt nie ma sensu. Zaostrzenie reguły albo ręczny wpis w bazie nie może więc wyłączyć listy w web, a pełne reguły zadziałają przy następnej edycji (`Product.restore`, `Recipe.restore`, `DayPlan.restore`).

13. **Gdzie i dlaczego zaokrąglasz?**
    Tylko w `@sano/core/format` (`packages/core/src/presentation/format.ts`), przy wyświetlaniu. Obliczenia idą na surowych liczbach, żeby suma się nie rozjeżdżała, a web i admin pokazywały to samo. Szczegóły w sekcji 6.

14. **Jak liczysz „dziś”?**
    Port `Clock` z implementacją `zonedClock(APP_TIME_ZONE)` przez `Intl.DateTimeFormat.formatToParts`. Serwer w Dockerze ma UTC, a po północy czasu polskiego „dziś” z zegara serwera byłoby jeszcze wczoraj. Daty są tekstem RRRR-MM-DD, a arytmetyka idzie na północy UTC (`calendar.ts`), więc zmiana czasu nie przesuwa dni.

15. **Jak działa podgląd makro na żywo w adminie, skoro domena ma być na serwerze?**
    Domena jest czysta, więc może działać w przeglądarce. `@sano/core/preview` nie ma `server-only`, zamienia tekst z pól na liczby (`parseDecimal`) i woła `nutritionPerServing`, `checkSubstituteKcal` oraz `checkKcalConsistency` (ostrzeżenie kcal produktu, `previewProductKcal`; limity zapisu sprawdza wspólne `isPlausiblePer100g`). Reguła jest jedna, bez kopii w aplikacji. Dane produktów (makro na 100 g) dostarcza serwer w `RecipeFormDto`, a próg ostrzeżenia produktu serwer przekazuje do formularza jako prop. Wynik mapuje na DTO to samo `toKcalCheckDto` co strona serwerowa.

16. **Dlaczego składniki przepisu zapisujesz metodą „usuń i wstaw”?**
    Nic poza przepisem nie wskazuje na id składników, a aktualizacja wiersz po wierszu złamałaby `@@unique([recipeId, productId])` przy zamianie produktów między wierszami. Miary produktu zapisuję odwrotnie, po id (`upsert`), bo wskazują na nie przepisy.

17. **Jak zapewniasz, że usunięcie grupy nie zostawi przepisu bez grupy przy dwóch równoległych usunięciach?**
    `deleteIfUnused` blokuje wiersze przepisów tej grupy (`SELECT … FOR UPDATE`, w stałej kolejności, bez zakleszczeń), sprawdza sieroty i szablony, a potem usuwa. Wszystko w jednej transakcji (`prisma-recipe-group-repository.ts`).

18. **Dlaczego przyciski stanu wysyłają stan docelowy, a nie „przełącz”?**
    Idempotencja. Dwuklik albo ponowienie po konflikcie daje ten sam wynik: przycisk „Zjedzony” wysyła `EATEN`, a gdy jest wciśnięty, `PLANNED` (`meal-state-buttons.tsx`). Do tego `from` (stan z ekranu) pozwala odróżnić ponowienie (stan w bazie = docelowy, przechodzi) od zmiany z nieaktualnej karty (stan w bazie inny, `ConflictError`). Reguły „zjedzony tylko z przepisem, dziś i wstecz” są w `DayPlan.changeMealState`, a UI tylko je odzwierciedla przez `canMarkEaten` z DTO, bez liczenia dat w kliencie.

19. **Dlaczego w planie dnia nie ma już liczby porcji?**
    Decyzja użytkownika z 2026-12-02 (`tasks/lessons.md`, ADR 005 pkt 6): plan opisuje, co ja zjem, a gotowanie na kilka osób to osobna sprawa. Posiłek = 1 porcja (`MEAL_SERVINGS` w `summarizeDay`), a porcje zostały tylko na ekranie przepisu jako kalkulator „ile przygotować”. Zmiana szła przez wszystkie warstwy: domena (`MealSlot.servings`, `changeServings`), core (use case, DTO), migracja usuwająca kolumnę i UI. Koszt: zapisane dni z porcjami > 1 przeliczyły się na 1 porcję.

20. **Co byś zmienił przy skalowaniu?**
    - Logowanie i konta (profil może stać się kontem, ADR 005), bo dziś bezpieczeństwo to tylko VPN.
    - Testy domeny i use case'ów z repozytoriami w pamięci (moduły biorą `Pick<Repositories>`).
    - Unikalność nazw bez wielkości liter w bazie (indeks na `lower(name)`), a nie tylko w use case'ie.
    - Snapshot makro w planie dnia, jeśli historia ma być niezmienna.
    - Zapytania zbiorcze zamiast pętli `update` w transakcjach.
    - Cache odczytu katalogu.
    - Przy aplikacji natywnej: Route Handlers albo API nad tymi samymi fasadami.
    - Kolejka zmian offline (planowane w `tasks/todo.md`).

21. **Jakie błędy rozróżniasz i jak trafiają do UI?**
    `ZodError` (pole), `ValidationError` (reguła domeny z polem), `ConflictError` (konflikt, opcjonalnie z polem), `DomainError` (komunikat ogólny), `NotFoundError` (not-found). Mapuje je `toFormError` w `apps/*/src/features/forms/action-result.ts`. Każdy inny błąd jest awarią i trafia do error boundary.

22. **Jak wersjonujesz aplikacje w monorepo i dlaczego nie jedną wspólną wersją?**
    Każda aplikacja (`@sano/web`, `@sano/admin`) ma własny SemVer i `CHANGELOG.md`, bo są wdrażane jako osobne obrazy i zmieniają się niezależnie; wspólny numer nie mówiłby, czy dana aplikacja się zmieniła. Używam Changesets: zmiana dostaje plik `.changeset/*.md` (aplikacja, poziom, zdanie po polsku), a `pnpm release:version` podbija wersje i dopisuje changelog. Pakiety `packages/*` są w `ignore` w `.changeset/config.json`, bo nic nie idzie do npm. Alternatywy odrzucone w ADR 006: git-cliff (wpisy techniczne, po angielsku, bez wiedzy, której aplikacji dotyczy commit) i release-please (wymaga GitHuba, a repo jest lokalne).

23. **Skąd aplikacja zna swoją wersję w runtime i dlaczego nie czyta `package.json` przy każdym żądaniu?**
    `next.config.ts` czyta `version` z własnego `package.json` i ustawia `env: { APP_VERSION }`. Next podstawia tę wartość w kodzie przy `next build` (inlining), więc w runtime nie ma odczytu pliku, a w obrazie standalone nie trzeba go kopiować. Komponent importuje stałą z `src/features/app-version/app-version.ts`. Skutek: wersja jest „zamrożona” w buildzie, a w `pnpm dev` po `release:version` trzeba zrestartować serwer.

24. **Po co sprawdzanie `APP_VERSION` w Dockerfile, skoro aplikacja i tak zna wersję?**
    Aplikacja bierze wersję z `package.json`, a etykieta obrazu z argumentu builda, czyli dwa niezależne źródła. Sprawdzenie (`RUN test …` po `next build`) gwarantuje, że etykieta nie kłamie. `unknown` (zwykły `docker compose build`) przechodzi, więc nie wymuszam skryptu. Sprawdzenie jest po `next build`, żeby zmiana argumentu nie unieważniała cache najdroższego kroku.

25. **Jakie są słabości tego procesu wydań?**
    Wymaga dyscypliny: o changesecie łatwo zapomnieć. `release:status` to przypomnienie: porównuje śledzone pliki z `master`, więc nie widzi nowych plików przed `git add`, zmian tylko w `packages/*` ani zmian już zacommitowanych. Changeset tylko z pakietem po cichu niczego nie wydaje, a aplikacja z pakietem w jednym pliku daje błąd. Wersję `unknown` w etykiecie daje obejście skryptu. Changelog ma angielskie nagłówki i skrót commita (domyślny generator). Złagodzenie: `changeset add --minor @sano/web -m …` odrzuca nazwy pakietów; w razie potrzeby własny generator changelogu.

26. **Dlaczego własny `Select`, skoro jest natywny `<select>`?**
    Natywna lista wygląda inaczej w każdej przeglądarce i nie da się jej ostylować pod motyw „Zeszyt w kratkę”. Własna lista trzyma wzorzec WAI-ARIA select-only combobox (`packages/ui/src/select/use-listbox.ts`), klawiaturę jak w natywnej i ukryty `<input name>`, więc współpracuje z Server Actions przez `FormData`. Koszt: więcej kodu do utrzymania (ok. 1300 linii w `select/`) i brak testów automatycznych w MVP. Używają ich już wszystkie formularze i filtry (profil w web, przepis, produkt i filtry w adminie), a natywnych `<select>` w aplikacjach nie ma. Koszt jest realny: np. własna obsługa IME, `aria-live` i fokusu zamiast darmowych zachowań przeglądarki.

27. **Jak własna lista trafia do `FormData` i co z wartościami spoza opcji?**
    Przez ukryty `<input name>`. `Select` nie wysyła wartości spoza `options`, `MultiSelect` wysyła tylko wartości z `options`, w ich kolejności (`select.tsx`, `multi-select.tsx`). Wymagane pole waliduje się przy wysyłce przed Reactem (`use-required.ts`), a wynik i tak sprawdza Server Action. Uwaga: ukryty input nie emituje `change`, więc filtr wysyłany od razu ma brać wartość z `onValueChange`, a nie z `form.requestSubmit()` (`tasks/ui-backlog.md`); filtry w adminie omijają problem, wysyłając się dopiero przyciskiem „Filtruj”. Pułapka przy polach powtarzanych w wierszach: wartość spoza opcji nie jest wysyłana, więc parowanie `getAll` po indeksie się rozjeżdża. Rozwiązanie w `product-form.tsx`: własny ukryty `<input name="measureUnitId">` w każdym wierszu, z `""` dla wartości spoza listy.

28. **Czym `Combobox` różni się od `Select` i jak szuka?**
    `Select` to „select-only combobox” (fokus na `<div role="combobox">`, nic się nie wpisuje), `Combobox` to pole tekstowe z `aria-autocomplete="list"` (`packages/ui/src/select/combobox.tsx`). Wpisany tekst zawęża listę po fragmencie `searchText ?? label`, znormalizowanym bez wielkości liter i polskich znaków (`normalize.ts`; `ł` osobno, bo NFD go nie rozkłada). Używamy go do wyboru produktu w składniku, gdzie pozycji jest dużo (`ingredients-editor.tsx`). Wspólna logika listy jest w `useListbox` w trybie `editable`.

29. **Jak `Combobox` radzi sobie z czytnikiem ekranu, IME i wyjściem z pola?**
    Id pozycji wynika z wartości (`optionKey`), nie z indeksu, więc po zawężeniu listy `aria-activedescendant` wskazuje właściwą pozycję. Liczbę wyników ogłasza `aria-live` („3 wyniki”, polska odmiana w `resultsLabel`), brak wyników to `role="presentation"`. Podczas kompozycji IME klawisze są ignorowane. Tab zatwierdza podświetlenie, Escape i wyjście bez podświetlenia wracają do nazwy wybranej pozycji, a pusty tekst (Enter albo wyjście) czyści wybór. Czytników (NVDA, VoiceOver) nie sprawdzano, tylko drzewo dostępności Playwright.

## 12. Ćwiczenia do nauki

1. Otwórz `packages/domain/src/recipes/portion-calculator.ts` i policz ręcznie „Owsiankę bananową” z seeda dla 2 porcji. Podaj gramy, ilość miar i kcal na porcję. Potem sprawdź na `/przepisy/<id>?porcje=2`, czy liczby się zgadzają po zaokrągleniu.
2. Prześledź, co się stanie, gdy w dwóch kartach naraz klikniesz „Pomiń” przy różnych posiłkach w tym samym niezapisanym dniu. Wskaż w `packages/core/src/application/meal-planning/day-plan.ts#changeDay` i `prisma-day-plan-repository.ts#save`, który zapis wygra, dlaczego użytkownik nie zobaczy błędu i czy oba posiłki będą pominięte. Potem ten sam scenariusz, ale karta A kliknie „Zjedzony”, a karta B (nieodświeżona) „Pomiń” przy **tym samym** posiłku: jaki komunikat zobaczy B i ile razy `changeDay` wywoła funkcję zmiany?
3. Otwórz `packages/domain/src/recipes/recipe-products.ts#checkRecipeProducts` i wyjaśnij, dlaczego zarchiwizowany produkt może zostać jako składnik przy edycji, ale nie może trafić jako zamiennik pod inny składnik. Podaj komunikat dla tego drugiego przypadku.
4. Prześledź usunięcie grupy „Do 450 kcal” po seedzie. Które przepisy i który profil zablokują usunięcie i jaki dokładnie komunikat zobaczy admin? (`DeleteRecipeGroup`, `deleteIfUnused`.)
5. Wyjaśnij na podstawie `ResolveDay` i `selectDayAction`, co zobaczy użytkownik, który wieczorem wybrał piątek, a otworzył aplikację rano następnego dnia. Dlaczego „dziś” usuwa ciasteczko zamiast je zapisać?
6. W `packages/domain/src/meal-planning/kcal-goal.ts` wyjaśnij, dlaczego dla 1999,5 kcal przy celu 2000 status to `MET`, a dla 2000,5 to `OVER`. Jak wiąże się to z `formatKcal`?
7. Otwórz `DayPlan.restore` i `DayPlan.create` w `packages/domain/src/meal-planning/day-plan.ts`. Odpowiedz: co zobaczy użytkownik i co trafi do bazy, gdy w zapisanym dniu jakiś posiłek ma w bazie `state = EATEN` i `recipeId = null`, a użytkownik kliknie „Pomiń” przy innym posiłku? Czy w obecnym kodzie da się dojść do takiego stanu bez ręcznego wpisu w bazie? (Wskazówka: kto może usunąć przepis i jakiego statusu, `onDelete: SetNull` na `MealSlot.recipeId`.)
8. Otwórz `apps/web/src/features/day-plan/meal-state-buttons.tsx`. Wyjaśnij, dlaczego zablokowany „Zjedzony” ma `aria-disabled` i `onClick` z `preventDefault`, a nie `disabled`, i co się stanie, gdy ktoś wyśle ten formularz z wyłączonym JS w przyszłym dniu (który komunikat, z której warstwy).
9. Otwórz `.changeset/config.json` i `Dockerfile` (etap `build`). Wyjaśnij: (a) co się stanie, gdy dodasz `.changeset/x.md` z `"@sano/core": minor` i `"@sano/web": patch` naraz, (b) dlaczego `RUN test "${APP_VERSION}" = …` stoi po `pnpm --filter … build`, a nie przed, (c) jaką wersję pokaże `/profil` i jaką etykietę będzie miał obraz po zwykłym `docker compose up --build`.
10. Zamień w ustawieniach próg zamienników na 9% i otwórz „Jajecznicę ze szpinakiem i pomidorem” w adminie. Przewidź treść ostrzeżenia przy chlebie bezglutenowym, zanim je zobaczysz (sekcja 7).

11. Otwórz `packages/ui/src/select/multi-select.tsx` i `apps/admin/src/features/ui-showcase/select-showcase.tsx`. Przewidź, co trafi do `FormData` (`getAll`), gdy `defaultValue` zawiera wartość nieobecną w `options`, a potem sprawdź na `/komponenty` w sekcji „Przypadki brzegowe”. Dlaczego ukryty input nie wystarcza do auto-wysyłki filtra?
12. Otwórz `packages/ui/src/select/use-required.ts` i sekcję „Pole wymagane” na `/komponenty`. Wyjaśnij, dlaczego nasłuch walidujący jest w fazie capture, a `stopPropagation` w zwykłym nasłuchu (i czemu nie w capture), jak to zatrzymuje `submitWithoutReset` i `<form action>` oraz co się stanie przy wysyłce przed hydratacją. Potem w `apps/admin/src/features/recipes/recipe-form.tsx` i `recipe-input.ts` ustal, skąd pochodzi komunikat „Wybierz co najmniej jedną grupę”, który admin widzi z JS i bez JS.
13. Otwórz `apps/web/src/features/recipes/servings-stepper.tsx`. Kiedy widać „Zalecana liczba porcji: N”, czy znika po kliknięciu „−” i czym różni się od dawnego „Przepis bazowo”? Sprawdź na przepisie z `baseServings` > 1.
14. Otwórz `apps/admin/src/features/products/product-form.tsx` (wiersz miary) i `apps/admin/src/features/products/actions.ts` (`formData.getAll("measureUnitId")`). Przewidź, co się stanie z parowaniem miar, gdyby ukryty input zastąpić atrybutem `name` na `Select`, a miara w drugim wierszu została usunięta ze słownika. Sprawdź, jaką wartość wyśle wiersz teraz i jaki komunikat zobaczy admin.
15. Otwórz `packages/ui/src/select/combobox.tsx` i `normalize.ts`. Przewidź, co zobaczy użytkownik, który w polu produktu z wybranym „Jogurtem naturalnym” zaznaczy tekst, skasuje go i kliknie poza pole; co, gdy wpisze „xyz” i naciśnie Enter; co, gdy wpisze „nat” i naciśnie Tab. Potem sprawdź na `/komponenty`, w sekcji „Lista z wyszukiwaniem (Combobox)”, i wyjaśnij rolę `searchText` w `ingredients-editor.tsx`.

## 13. Rozbieżności i otwarte pytania

### Rozbieżności między dokumentacją a kodem

Dokumentacja i kod się zgadzają, z jednym wyjątkiem poniżej (różnica w kropce między komunikatem klienta i serwera „Wybierz co najmniej jedną grupę” poprawiona 2026-12-03: oba bez kropki). Wcześniejsze poprawki dokumentacji (nagłówek „Na 1 porcję” w opisie kroku 3 zadania „plan dnia bez porcji”, komentarz `loadRecipesFor`, przykład `"use client"` w `apps/web/CLAUDE.md`) poprawiono 2026-12-03.

Rozbieżność znana, niepoprawiona (czeka na decyzję): miary produktu wracają z bazy bez `orderBy` (`productInclude` w `packages/core/src/infrastructure/prisma/mappers.ts` ma tylko `measures: { include: { unit: true } }`). Kolejność wierszy miar w formularzu i w edytorze składników może więc zależeć od kolejności zwracanej przez PostgreSQL, a nie od ustalonej reguły. Parowanie `measureUnitId` / `measureId` / `measureGrams` po indeksie w akcji dotyczy kolejności z formularza, więc nie zależy od tego, ale lista `measureOptions` w przepisie tak.

### Otwarte pytania

1. Wersja w `pnpm dev` zostaje stara po `release:version` do restartu serwera (opisane w `docs/conventions.md`). Czy to wystarcza, czy `next.config.ts` ma ją odświeżać? Nie ustalono.
2. `release:status` jest tylko przypomnieniem (nie widzi zmian tylko w `packages/*`). Czy dodać hook lub krok w `/review`, który to wymusza? ADR 006 tego nie zakłada.
3. Podmiana pól wyboru na `Select` / `Combobox` jest zrobiona (web: profil; admin: produkt, przepis, filtry). Czytniki ekranu (NVDA, VoiceOver) nie były sprawdzane, tylko drzewo dostępności Playwright.
4. Czy ustalić kolejność miar produktu (`orderBy` w `productInclude`, np. po nazwie miary albo pozycji)? Dziś jej nie ma (patrz rozbieżność wyżej). Wymagałoby to też decyzji, czy kolejność w formularzu ma być stała po zapisie.
5. Czy `Combobox` wejdzie do `apps/web` (np. wybór przepisu)? Wymaga sprawdzenia iOS: klawiatura ekranowa, `text-base`, cel dotyku szewronu (JSDoc w `combobox.tsx`). Do tego czasu w web tylko `Select`.

### Ustalone (dawniej otwarte pytania, decyzje właściciela produktu 2026-12-02 i 2026-12-03)

0. **Ograniczenia `Select` / `MultiSelect` (`tasks/ui-backlog.md`, „Decyzje użytkownika (2026-12-03)”):** przycinanie listy przez kontener z `overflow` rozwiązać przed podmianą (**zrobione**, Popover API, commit 87a4abc); `required` ma pokazywać komunikat przy wysyłce (**zrobione**, `use-required.ts`); strona `/komponenty` ma w przyszłości przejść do Storybooka (do tego czasu zostaje); filtry (`recipe-filters`, `product-filters`) wysyłają się dopiero po akceptacji przyciskiem, a nie od razu po zmianie (**zrobione**, commit 8c30b83); changeset przy tej zmianie pusty, prawdziwy wpis przy podmianie w formularzach.
1. **`DayPlan.restore` a zjedzony posiłek bez przepisu:** odczyt ma tolerować takie dane i traktować posiłek jak zaplanowany, żeby jeden zły wiersz nie blokował zmian w całym dniu. **Zrobione** (commit 073011e): `DayPlan.restore` zamienia taki posiłek na `PLANNED`, poprawka trafia do bazy przy następnym zapisie dnia.
2. **Ostrzeżenie kcal produktu:** ma być na żywo w formularzu (przez `@sano/core/preview`). **Zrobione** (commit 15bbfe8): `previewProductKcal`, `KcalWarning` w wariantach `live` i `saved`.
3. **Równoległa edycja szkicu produktu:** zostaje „ostatni zapis wygrywa”. Szkic edytuje jeden admin, kontrola wersji nie jest potrzebna.
4. **Nazwa przepisu:** celowo nieunikalna, bo dwa warianty przepisu mogą się nazywać tak samo.
5. **Oznaczanie przepisów z „niepodobnym” zamiennikiem na liście w adminie:** zadanie po MVP (`tasks/todo.md`).
6. **Usuwanie profili:** zadanie po MVP (`tasks/todo.md`); dziś profilu nie da się usunąć.
7. **`PublishRecipe` bez sprawdzania wersji:** zostaje, wystarczy ostrzeżenie w tekście potwierdzenia.
8. **`ChangeMealState` a ponowienie w `changeDay` (decyzja 2026-12-03):** zostaje `ConflictError` dla nieaktualnej karty; jedno zbędne ponowienie (dodatkowy odczyt) jest akceptowalne, bez osobnego typu błędu.
9. **Podsumowanie przyszłego dnia (decyzja 2026-12-03, review S13):** główna liczba zostaje „spożyte” (P7), bez zamiany na zaplanowane kcal.
10. **Zamykanie otwartej listy, gdy pole zniknie z widoku:** zrobione od commitu 87a4abc (`isHidden` w `packages/ui/src/select/use-listbox.ts` zamyka listę, jak natywny `<select>` w Chrome; `tasks/ui-backlog.md`).
11. **Filtry bez rozwijania listy przed hydratacją:** zaakceptowane przez właściciela produktu (decyzja 3 w `tasks/ui-backlog.md`, „Decyzje użytkownika (2026-12-03)”, i pytanie 3 w `tasks/todo.md`). Admin to narzędzie desktopowe z JS; przed hydratacją formularz wysyła wartości z adresu.

## 14. Co się zmieniło od ostatniej wersji

Poprzednia wersja: commit 6cc52b2 (z niezacommitowanym krokiem 1 zadania B). Teraz: 4023103 (commity 073011e, 024b5bf, 4023103).

- Zmiana stanu posiłku jest gotowa we wszystkich warstwach: domena (`DayPlan.changeMealState`, `canMarkEatenOn`, `restore` naprawia zjedzony bez przepisu), core (`ChangeMealState` jako `day.changeState`, pola `state` i `from`, `ConflictError` przy zmianie z nieaktualnej karty, DTO `canMarkEaten` i `eatenVsGoal`), web (`changeMealStateAction`, `MealStateButtons` z `aria-pressed`, `aria-disabled` dla przyszłego dnia i jedną podpowiedzią na dzień). UC-W10 opisany w pełni.
- Posiłek w planie to zawsze 1 porcja (`MEAL_SERVINGS`). Usunięte `day.changeServings`, `MealSlot.servings` (migracja `20261202120000_drop_meal_slot_servings`), przyciski porcji na karcie; link do przepisu `?porcje=1`. UC-W8 oznaczony jako usunięty.
- Podsumowanie dnia: spożyte na tle celu (główna liczba), zaplanowane z komunikatem UNDER / MET („Plan osiąga cel.”) / OVER, tabela makro spożyte / zaplanowane.
- Karta posiłku: plakietka stanu, zwijanie zjedzonego i pominiętego przez `<details>`, `MacroFacts`, akcje w jednej linii (`Button` `size: "fill"`), ikony w `@sano/ui`, strzałki tygodnia jako SVG.

Zmienione sekcje: nagłówek, 2 (aktorzy), 3 (ekran `/`), 4 (wstęp, UC-W5, UC-W7, UC-W8, UC-W9, UC-W10), 5 (posiłek: diagram i nowa tabela), 6 (makro posiłku = 1 porcja, nowy przykład liczbowy dla planu, usunięty przykład karty przy 3 porcjach), 7 (wiersze stanu posiłku i porcji), 8 (erDiagram bez `servings`, opis migracji), 10 (bez JS, mobile-first, dostępność), 11 (pytania 4, 9, 18 zmienione, nowe 19, numeracja do 21), 12 (ćwiczenia 2 i 7 zmienione, nowe 8), 13 (dwie nowe rozbieżności, pytanie otwarte o ponowienie, punkt 1 „Ustalone” zrobiony).

Bez zmian: sekcje 1 i 9 (przepływ wyboru przepisu nie zależał od porcji), przypadki admina.

### Aktualizacja 2026-12-03 (ADR 006, później commit d122eea)

Stan bazowy bez zmian: commit 4023103. Dodano osobne wersjonowanie aplikacji web i admin (Changesets):

- Nowy przypadek UC-D1 (sekcja 4, podsekcja „Proces deweloperski”): przepływ `changeset add` → `release:status` → `release:version` → commit → `release:tag` → `docker:up`, ograniczenia, gdzie widać wersję, mapa funkcji na kod.
- Zmienione sekcje: nagłówek, 1 (akapit o wersjach), 2 (deweloper jako aktor), 3 (wersja na `/profil` w web i w górnym pasku admina), 4 (UC-D1), 10 (wiersz „Wersjonowanie i identyfikacja wdrożenia”), 11 (pytania 22–25), 12 (ćwiczenie 9, dawne 9 jest teraz 10), 13 (rozbieżności 4–5, otwarte pytania 2–3).
- Bez zmian: sekcje 5–9 i pozostałe przypadki użycia.

### Aktualizacja 2026-12-03 (commit 15bbfe8)

Stan bazowy: wcześniejszy opis z commitu 4023103 plus ADR 006 (teraz w commicie d122eea). Od tego czasu: 39bd164 (poprawki dokumentacji) i 15bbfe8 (ostrzeżenie kcal produktu na żywo).

- Ostrzeżenie kcal produktu liczy się przy wpisywaniu, a nie po zapisie: `previewProductKcal` (`@sano/core/preview`), `toKcalCheckDto` i `KcalCheckDto.enteredKcal`, `isPlausiblePer100g` w domenie, `KcalWarning` w wariantach `live` i `saved`, region `role="status"` stale w DOM. `previewSubstituteKcal` także zwraca `null` przy niepoprawnym progu.
- Poprawione miejsca: sekcja 3 (ekrany produktu), UC-A3 (nowe kroki, warunki milczenia podglądu, dostępność, mapa na kod), UC-A11 (kiedy działa nowy próg), sekcja 7 (wiersz ostrzeżenia produktu), pytanie 15, sekcja 13 (rozbieżności rozwiązane, „Ustalone” pkt 2 zrobiony), nagłówek.
- UC-D1 bez zmian merytorycznych; tagi 0.1.0 już istnieją.

### Aktualizacja 2026-12-03 (commit 71eaffd)

Stan bazowy: 15bbfe8. Od tego czasu: 71eaffd (komponenty `Select` i `MultiSelect`).

- Nowe wejście `@sano/ui/select` (`packages/ui/src/select/`, `"use client"`), ikona `ChevronDownIcon`, token `--radius-check`, lint dla `packages/ui`.
- Strona robocza `/komponenty` w adminie (`apps/admin/src/app/komponenty`, `features/ui-showcase`), niepodlinkowana w menu. Opisana jako UC-A12.
- Formularze web i admina jeszcze nie używają nowych list (plan: `tasks/ui-backlog.md`).
- Zmienione sekcje: nagłówek, 3 (wiersz `/komponenty`), 4 (UC-A12), 10 (wiersz o komponentach klienckich i lincie UI), 11 (pytania 26–27), 12 (ćwiczenie 11), 13 (otwarte pytanie 3), 14.
- Bez zmian: sekcje 1, 2, 5–9 (żaden przepływ domenowy się nie zmienił). `tasks/todo.md` ma niezacommitowany plan, nieopisany jako stan aplikacji.

### Aktualizacja 2026-12-03 (commit 87a4abc)

Stan bazowy: 71eaffd. Od tego czasu: 87a4abc (grupy przepisu jako `MultiSelect`, zalecana liczba porcji, poprawki `Select`).

- Admin: grupy w formularzu przepisu to `MultiSelect` (`required`, „Wybierz co najmniej jedną grupę”), pusty słownik pokazuje tekst z linkiem do `/grupy`. Akcja i core bez zmian (te same pola `groupId`). Opisane w UC-A8 i UC-A9.
- Web: ekran przepisu pokazuje „Zalecana liczba porcji: N” przy `baseServings` > 1 zamiast „Przepis bazowo” (UC-W9, krok 6).
- `@sano/ui/select`: lista w top layer (Popover API), wysokość dopasowana do miejsca, `required` z komunikatem przy wysyłce (`use-required.ts`). Opisane w UC-A12 i w pytaniach 26–27.
- `scripts/dev-origins.ts`: wspólne `allowedDevOrigins` (sekcja 10).
- `/komponenty`: nowe sekcje „Pole wymagane” i „W kontenerze z overflow” (sekcja 3).
- Poprawione błędy poprzedniej wersji: „`required` to tylko `aria-required`” (nieprawda, UC-A12), otwarte pytanie 3 (teraz w „Ustalone” jako pkt 0), lista sekcji `/komponenty`.
- Zmienione sekcje: nagłówek, 3, 4 (UC-A8, A9, A12, W9), 10, 11 (pytania 26–27), 12 (ćwiczenia 12–13), 13, 14.
- Bez zmian: sekcje 1, 2, 5–9 (domena, model danych i przepływy bez zmian).

### Aktualizacja 2026-12-04 (commit 8c30b83)

Stan bazowy: 87a4abc (commity 6fe1a90, 2eea9e9 to poprawka komunikatów `required` bez kropki i dokumentacja). Od tego czasu: 8c30b83 (pozostałe listy na `@sano/ui/select`, nowy `Combobox`).

- `@sano/ui/select`: nowy `Combobox` (lista z wyszukiwaniem: filtr po `searchText ?? label` bez polskich znaków, `aria-live` z liczbą wyników, id pozycji z wartości, Tab zatwierdza, pusty tekst czyści wybór, Escape przywraca nazwę, obsługa IME i zmiany wartości z zewnątrz). `use-listbox.ts` ma tryb `editable`, `optionKey`, `openAtSelected`, `openAt`, `highlight`. Nowy `normalize.ts`. Komunikaty `required` bez kropki (np. „Wybierz pozycję”).
- Z `@sano/ui` usunięto stary komponent pola wyboru oparty na natywnym `<select>`; opis go już nie wspomina.
- Web: pora i grupa posiłku w profilu to `Select` `size="lg"` (UC-W2, UC-W3).
- Admin: miara w produkcie (`Select` + własny ukryty `measureUnitId` na wiersz, `""` dla wartości spoza listy), produkt w składniku i zamienniku (`Combobox`, `searchText` = nazwa), miara w składniku (`Select`), nowy zamiennik z fokusem w polu produktu, filtry przepisów i produktów (`Select`, wysyłka „Filtruj”, id `*-filter-*`, `STATUS_SELECT_OPTIONS`). `/komponenty`: sekcja „Lista z wyszukiwaniem (Combobox)”.
- Zmienione sekcje: nagłówek, 3 (wiersze `/`, `/produkty`, `/przepisy/nowy`, `/komponenty`, `/profil`), 4 (UC-W2, UC-A1, UC-A2, UC-A7, UC-A8, UC-A12), 7 (wiersze `required` i miary), 10, 11 (pytania 26–29), 12 (ćwiczenia 14–15), 13 (rozbieżność o kolejności miar, otwarte pytania 3–5, „Ustalone” 10–11, pkt 0 „Ustalone”), 14.
- Bez zmian: sekcje 1, 2, 5, 6, 8, 9 (domena, model danych i przepływy bez zmian).
