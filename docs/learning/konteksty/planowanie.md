# Planowanie: profile, szablon posiłków i plan dnia

Kontekst `meal-planning` w kodzie: `packages/domain/src/meal-planning`, `packages/core/src/application/meal-planning`. Tylko w web (moduły `profiles` i `day` fasady web). Admin nie widzi profili ani planów.

## Po co

To główna część aplikacji użytkownika. Każdy domownik ma profil z celem kcal i szablonem dnia (np. śniadanie 7–9 z grupy „Śniadania”, obiad 13–15, kolacja). Na ekranie głównym widzi tydzień, wybiera dzień i do każdego posiłku wybiera przepis z grupy tego posiłku. W ciągu dnia oznacza posiłki jako zjedzone albo pominięte, a podsumowanie pokazuje spożyte kalorie na tle celu i to, ile jeszcze zaplanowano.

## Reguły

| Reguła                                                                                                                                                                                                                                                       | Dlaczego biznes tego chce                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Przepis wybierany tylko z grupy posiłku, bez przełączania grup. Reguła w domenie (`day-plan.ts`: „…nie należy do grupy posiłku”, lessons 2026-12-02, [decyzja 4](../decyzje.md))                                                                             | Grupa w szablonie to decyzja użytkownika, co je w danym posiłku. Reguła w domenie, bo formularz da się obejść                                 |
| Wybrać można tylko opublikowany przepis (`day-plan.ts`)                                                                                                                                                                                                      | Szkice i archiwum nie trafiają do nowych planów                                                                                               |
| Przepis, który już jest w posiłku, zostaje, nawet gdy później wypadnie z grupy albo zostanie zarchiwizowany (`day-plan.ts`)                                                                                                                                  | Zmiany w katalogu nie psują zapisanych dni                                                                                                    |
| Nowy dzień powstaje z szablonu przy pierwszej zmianie. Sam podgląd niczego nie zapisuje (ADR 005)                                                                                                                                                            | Brak pustych dni w bazie, a dzień zawsze wygląda jak szablon, dopóki go nie ruszysz                                                           |
| Posiłki dnia mają kopię nazwy, pory i grupy. Zmiana szablonu nie przepisuje zapisanych dni (ADR 005)                                                                                                                                                         | Zmiana nawyków od jutra nie zmienia historii                                                                                                  |
| Posiłek w planie to zawsze 1 porcja przepisu. Liczba porcji jest tylko na ekranie przepisu i niczego nie zapisuje (lessons 2026-12-02, ADR 005 pkt 6, [decyzja 9](../decyzje.md))                                                                            | Użytkownik planuje to, co sam zje. Gotowanie dla kilku osób to osobna sprawa i nie może zawyżać jego makro                                    |
| 1–8 posiłków dziennie, cel kcal 800–6000 (`profile.ts`)                                                                                                                                                                                                      | Granice sensowne dla planu dnia                                                                                                               |
| „Dziś” liczone w strefie Europe/Warsaw, nie z zegara serwera (ADR 005)                                                                                                                                                                                       | Serwer w kontenerze ma zwykle UTC, a po północy aplikacja nie może pokazywać wczoraj                                                          |
| Planować i zmieniać można dowolny dzień z zakresu 1900–2999, także przeszły (ADR 005 pkt 4, `calendar.ts#isPlanDate`)                                                                                                                                        | Użytkownik planuje z wyprzedzeniem i uzupełnia posiłki, których nie oznaczył w dniu jedzenia                                                  |
| Wybrany dzień obowiązuje tylko w dniu wyboru, potem aplikacja wraca do „dziś” (ADR 005)                                                                                                                                                                      | Na telefonie sesja żyje tygodniami, a następnego ranka użytkownik chce zobaczyć dzisiejszy plan                                               |
| Zmiana planu trafia w dzień i profil widoczne na ekranie (ADR 005)                                                                                                                                                                                           | Nieaktualna karta przeglądarki nie zmieni innego dnia ani profilu                                                                             |
| Grupy używanej w szablonie nie da się usunąć, a w zapisanym dniu grupa jest tylko odpinana ([przepisy, UC-A6](przepisy.md#uc-a6-słownik-grup-przepisów))                                                                                                     | Szablon musi mieć działającą grupę, a historia nie blokuje porządków w słowniku                                                               |
| Zjedzony tylko z wybranym przepisem i tylko dziś albo wstecz („Posiłek z przyszłego dnia nie może być jeszcze zjedzony”). Pominięty zawsze. Cofnięcie zawsze, można też wprost zjedzony ↔ pominięty (`day-plan.ts`, ADR 005 pkt 7)                           | „Spożyte” muszą mieć kcal, a jedzenie z przyszłości to błąd. Pominąć można z wyprzedzeniem                                                    |
| Wybór przepisu dla pominiętego posiłku przywraca go do planu, zjedzony zostaje zjedzony (`day-plan.ts`, ADR 005 pkt 7)                                                                                                                                       | Wybór przepisu oznacza, że posiłek jednak będzie. Zmiana przepisu w zjedzonym to korekta tego, co faktycznie zjedzono                         |
| „Spożyte” to suma zjedzonych, „zaplanowane” to wszystko poza pominiętymi, także zjedzone. Cel osiągnięty, gdy różnica po zaokrągleniu do pełnych kcal wynosi 0 (ADR 005 pkt 7, `packages/domain/src/meal-planning/kcal-goal.ts`)                             | Pominięty posiłek nie zawyża planu. Ekran nie pokaże „2000 kcal” i jednocześnie „zostało 1 kcal”                                              |
| W przyszłym dniu główną liczbą podsumowania zostaje „spożyte” (czyli 0) ([drobne ustalenia](../decyzje.md#drobne-ustalenia))                                                                                                                                 | Jeden układ ekranu dla każdego dnia                                                                                                           |
| Zmiana stanu z nieaktualnej karty przeglądarki odrzucona: „Stan posiłku zmienił się w innej karcie. Odśwież stronę.” (ADR 005, `packages/core/src/application/meal-planning/day-plan.ts`)                                                                    | Klik w starej karcie nie cofnie po cichu zmiany, którą ktoś zrobił gdzie indziej. Dwuklik niczego nie psuje, bo przycisk wysyła stan docelowy |
| Zjedzony posiłek bez przepisu (przepis usunięty) aplikacja traktuje jak zaplanowany (ADR 005)                                                                                                                                                                | Jeden zły wpis nie blokuje zmian w całym dniu                                                                                                 |
| Karta posiłku i lista wyboru przepisu pokazują miniaturę zdjęcia przepisu (pominięty posiłek w odcieniach szarości, pusty posiłek bez miniatury); przepis bez zdjęcia ma grafikę talerza (decyzja użytkownika, `tasks/todo.md`, [decyzja 13](../decyzje.md)) | Przepisy łatwiej rozpoznać wzrokiem niż po samej nazwie, a plan dnia zostaje czytelny na telefonie                                            |
| Profilu nie da się usunąć, „Zmień profil” tylko zapomina wybór (`apps/web/CLAUDE.md`). Usuwanie z planami jest po MVP                                                                                                                                        | Brak potrzeby w MVP, a usunięcie kasowałoby historię planów                                                                                   |

## Przypadki użycia

Wspólny wzorzec błędów (`toFormError`) jest w [przeglądzie](../przeglad.md#błędy-i-walidacja). Akcje web sprawdzają, czy profil w formularzu zgadza się z ciasteczkiem `sano-profile` (`planContext`), żeby druga karta nie zapisała zmian do innego profilu.

### Profil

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
- Wynik: ciasteczko `sano-profile` = id profilu (`httpOnly`, `SameSite=Lax`, rok).
- Gdzie: `apps/web/src/app/page.tsx` → `features/profile/profile-chooser.tsx` → `features/profile/actions.ts#selectProfileAction` → `ListProfiles`, `GetProfile` (`packages/core/src/application/meal-planning/profiles.ts`) → `Profile.restore` (mapper).

#### UC-W2. Utworzenie profilu

- Aktor: domownik. Cel: nowa osoba z celem kcal i szablonem posiłków.
- Warunki wstępne: w słowniku jest co najmniej jedna grupa przepisów (jest potrzebna jako grupa posiłku).
- Scenariusz główny:
  1. `/profil/nowy` ładuje grupy (`recipeGroups.list`) i pokazuje `ProfileForm` (domyślny szablon 3 posiłków).
  2. Użytkownik wpisuje nazwę, cel kcal i układa posiłki (nazwa, pora: przedział / godzina / dowolna, grupa; ↑ / ↓ / Usuń / Dodaj posiłek w kliencie).
  3. Formularz wysyła pola proste jako tekst, a posiłki jako JSON w ukrytym polu `meals`. Pora i grupa to `Select` (`size="lg"`, cel dotyku 44 px), kontrolowane przez `value` i `onValueChange`; same `Select`-y nie mają `name`, bo wartość idzie w JSON-ie ([interfejs](../przekrojowe/interfejs.md)).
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
- Scenariusz: „Zmień profil” na `/profil` (sekcja „Inny domownik?”) → `forgetProfileAction` usuwa ciasteczko → `redirect("/")` → ekran wyboru (UC-W1).
- Wynik: ciasteczko usunięte, dane profilu zostają. Brak use case'u w core, bo to tylko operacja na ciasteczku.
- Gdzie: `apps/web/src/features/profile/actions.ts#forgetProfileAction`.

### Plan dnia

#### UC-W5. Podgląd planu dnia i tygodnia

- Aktor: domownik. Cel: zobaczyć, co i ile zje danego dnia na tle celu kcal.
- Warunki wstępne: profil wybrany.
- Scenariusz główny:
  1. `resolveSelectedDay()` czyta ciasteczko `sano-day` (`data@dzieńWyboru`) i woła `day.resolve`.
  2. `day.resolve` zwraca wybraną datę tylko wtedy, gdy wybrano ją dziś i mieści się w zakresie 1900–2999. W każdym innym przypadku zwraca dziś w strefie `APP_TIME_ZONE` (domyślnie `Europe/Warsaw`).
  3. Równolegle: `day.week` (7 dni pon–nd z zaplanowanymi kcal i flagą „ma przepis”) oraz `day.get` (posiłki, makro, sumy).
  4. `day.get` czyta zapisany plan, a jeśli go nie ma, buduje **niezapisany podgląd** z szablonu (`DayPlan.fromTemplate`, `saved: false`). Sam odczyt niczego nie zapisuje.
  5. Makro liczy `summarizeDay` (sekcja [Makro posiłku i dnia](#makro-posiłku-i-dnia)). DTO ma też `canMarkEaten` (`canMarkEatenOn(date, today)`).
  6. `DaySummary` (`apps/web/src/features/day-plan/day-summary.tsx`):
     - główna liczba: spożyte kcal („X kcal spożyte”) i „cel Y kcal”;
     - pasek w dwóch warstwach (zaplanowane jaśniej, spożyte pełnym kolorem, kolor ostrzegawczy przy OVER), ozdobny (`aria-hidden`);
     - „Zaplanowane X kcal.” z komunikatem: „Zostało X kcal do celu (Y%).” (procent w dół), „Plan osiąga cel.” albo „Ponad cel o X kcal (Y% celu).” (procent w górę);
     - tabela makro: wiersze „Spożyte” i „Zaplanowane”, kolumny Kalorie / Białko / Tłuszcze / Węgle (`th scope`).
  7. Karta posiłku (`meal-card.tsx`): nazwa z plakietką stanu („Zjedzony” / „Pominięty”, zaplanowany bez plakietki), pora, miniatura zdjęcia (`RecipePhoto size="thumb"`, 64 px, plik `_192x192`; przepis bez zdjęcia ma grafikę talerza; pominięty posiłek ma klasę `grayscale`; pusty posiłek bez przepisu nie ma miniatury), nazwa przepisu (link `/przepisy/<id>?porcje=1`) z kcal w tej samej linii, pod spodem `MacroFacts` (Białko / Tłuszcze / Węgle). Zjedzony i pominięty są zwinięte: makro pod „Makroskładniki” w natywnym `<details>`. Pominięty przepis jest przekreślony w kolorze `muted`. Miniatura jest osobnym linkiem do tego samego adresu co nazwa, ale z `tabIndex={-1}` i `aria-hidden="true"`: dla myszy i dotyku to duży cel, a klawiatura i czytnik ekranu mają tylko link z nazwą (bez dublowania). Adres zdjęcia buduje `recipeImageSources` ([interfejs](../przekrojowe/interfejs.md#zdjęcie-potrawy-recipephoto)).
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
- Wynik: zmienione ciasteczko, brak zapisu w bazie. Data nie trafia do adresu strony (decyzja użytkownika, ADR 005).
- Gdzie: `apps/web/src/features/day-plan/week-bar.tsx`, `date-picker.tsx`, `actions.ts#selectDayAction` → `ResolveDay`.

#### UC-W7. Wybór przepisu do posiłku

- Aktor: domownik. Cel: przypisać przepis do posiłku wybranego dnia.
- Warunki wstępne: profil wybrany, posiłek ma grupę.
- Scenariusz główny:
  1. „Wybierz przepis” → `/posilek/N`. Strona ustala dzień (`resolveSelectedDay`), czyta plan (`day.get`) i bierze posiłek N.
  2. `recipes.list({ groupId: grupa posiłku, query })` zwraca opublikowane przepisy tej grupy z makro na porcję i adresem zdjęcia, po nazwie. Każdy wiersz listy (`recipe-choice.tsx`) ma miniaturę (`RecipePhoto size="thumb"`) w linku z `tabIndex={-1}` i `aria-hidden="true"`; dla klawiatury i czytnika jest „Zobacz przepis”.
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
- Wynik: `MealSlot.recipeId` ustawione. Stan: pominięty wraca do zaplanowanego, zjedzony zostaje zjedzony. Kod: `DayPlan.chooseRecipe`.
- Gdzie: `apps/web/src/app/posilek/[n]/page.tsx` → `features/recipe-choice/recipe-choice.tsx`, `choose-recipe-button.tsx` → `features/day-plan/actions.ts#chooseRecipeAction` → `ChooseMealRecipe` (`packages/core/src/application/meal-planning/day-plan.ts`) → `DayPlan.chooseRecipe` (`packages/domain/src/meal-planning/day-plan.ts`) → `PrismaDayPlanRepository.save`. Pełny przepływ z diagramem w [przeglądzie](../przeglad.md#przepływ-żądania-od-kliknięcia-do-bazy).

#### UC-W8. Zmiana liczby porcji posiłku (usunięta)

Tej funkcji już nie ma: posiłek w planie to zawsze 1 porcja ([decyzja 9](../decyzje.md)). Wcześniej karta posiłku miała przyciski − / + i makro dnia liczyło się na N porcji. Usunięcie przeszło przez wszystkie warstwy (domena, use case, DTO, UI) i migrację `packages/db/prisma/migrations/20261202120000_drop_meal_slot_servings`, która usunęła kolumnę `MealSlot.servings`. Skutek: zapisane dni z porcjami > 1, także przeszłe „spożyte”, liczą się teraz jako 1 porcja. Liczbę porcji zmienia się tylko na ekranie przepisu ([UC-W9](przepisy.md#uc-w9-podgląd-przepisu-z-zamiennikami-z-porcjami)), bez zapisu.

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
  - Stan zmieniony w innej karcie: „Stan posiłku zmienił się w innej karcie. Odśwież stronę.”. `changeDay` łapie pierwszy `ConflictError` i ponawia, więc ten błąd pojawia się po drugim, identycznym sprawdzeniu (jedno zbędne ponowienie jest akceptowalne, [drobne ustalenia](../decyzje.md#drobne-ustalenia)).
  - Zły `state`, `from`, `position` albo `date` (pola bez odpowiednika na ekranie): „Nie udało się zapisać zmiany. Odśwież stronę.” (`planActionError`).
  - Inny profil w ciasteczku, zmieniony szablon przed pierwszym zapisem, konflikt wersji: jak w UC-W7.
  - Komunikat błędu pokazuje się pod przyciskami (`role="alert"`).
- Wynik: `MealSlot.state` = `PLANNED` / `EATEN` / `SKIPPED`. Zjedzony posiłek wlicza się do „spożyte” i „zaplanowane”, pominięty do żadnego.
- Gdzie: `apps/web/src/features/day-plan/meal-card.tsx` → `meal-state-buttons.tsx#MealStateButtons` → `actions.ts#changeMealStateAction` → `ChangeMealState` (`packages/core/src/application/meal-planning/day-plan.ts`, wystawiony jako `day.changeState` w `meal-planning-module.ts#createDayPlanning`) → `DayPlan.changeMealState`, `canMarkEatenOn` → `PrismaDayPlanRepository.save`.

## Cykl życia posiłku w planie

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

## Makro posiłku i dnia

Makro posiłku to `scaleRecipe(przepis, MEAL_SERVINGS).totalNutrition`, czyli zawsze 1 porcja, ze składników części głównej i wszystkich sekcji przepisu (sos, dip), bez zamienników (`MEAL_SERVINGS = Servings.of(1)` w `summarizeDay`, `packages/domain/src/meal-planning/day-summary.ts`). Algorytm przeliczenia jest opisany w [przepisach](przepisy.md#przeliczanie-porcji-i-makro). Suma dnia: `planned` bez pominiętych, `eaten` tylko zjedzone. Porównania z celem liczy `compareWithKcalGoal` (UNDER / MET / OVER) dwa razy: `plannedVsGoal` i `eatenVsGoal`.

`KCAL_GOAL_TOLERANCE = 0,5` (`kcal-goal.ts`) odwzorowuje zaokrąglenie ekranu do pełnych kcal: 1999,5 kcal przy celu 2000 to `MET` („Plan osiąga cel.”), a nie „2000 kcal” i „zostało 1 kcal”.

### Przykład: „Bulgur z indykiem i cukinią” w planie (1 porcja)

Przepis jest bazowo na 2 porcje, więc `ratio = 1 / 2 = 0,5` (link z karty: `/przepisy/<id>?porcje=1`). Ma część główną i sekcję „Sos jogurtowy”: `scaleRecipe` liczy obie tą samą proporcją, a `totalNutrition` sumuje składniki wszystkich części ([przepisy](przepisy.md#przeliczanie-porcji-i-makro)), więc sos wchodzi do kcal posiłku.

| Wiersz                      | Gramy | Na ekranie przepisu     | kcal        | B          | T           | W          |
| --------------------------- | ----- | ----------------------- | ----------- | ---------- | ----------- | ---------- |
| Filet z indyka              | 150   | „150 g”                 | 156         | 34,5       | 1,8         | 0          |
| Kasza bulgur                | 60    | „0,5 x szklanka (60 g)” | 205,2       | 7,2        | 0,78        | 45,6       |
| Cukinia                     | 150   | „0,5 x sztuka (150 g)”  | 25,5        | 1,8        | 0,45        | 4,65       |
| Oliwa z oliwek              | 5     | „1 x łyżeczka (5 g)”    | 44,2        | 0          | 5           | 0          |
| ↳ zamiennik: Olej rzepakowy | 5     | „1 x łyżeczka (5 g)”    | (poza sumą) |            |             |            |
| Sos: Jogurt naturalny       | 75    | „4 x łyżka (75 g)”      | 45,75       | 3,225      | 1,5         | 4,65       |
| Sos: Czosnek                | 2,5   | „0,5 x ząbek (3 g)”     | 3,725       | 0,16       | 0,0125      | 0,825      |
| Sos: Oliwa z oliwek         | 2,5   | „0,5 x łyżeczka (3 g)”  | 22,1        | 0          | 2,5         | 0          |
| **Posiłek (1 porcja)**      |       |                         | **502,475** | **46,885** | **12,0425** | **55,725** |

- Sos ma 71,575 kcal, czyli bez niego posiłek miałby 430,9 kcal. Oliwa występuje w obu częściach (produkt może się powtórzyć w innej części).
- Karta posiłku: **502 kcal** w linii z nazwą, pod spodem `MacroFacts`: Białko 47 g, Tłuszcze 12 g, Węgle 56 g.
- Bulgur jako jedyny przepis dnia, cel 2000 kcal, posiłek zaplanowany: `plannedVsGoal = compareWithKcalGoal(502,475; 2000)` → `UNDER`, różnica −1497,525, `ratio` 0,2512. Podsumowanie: „0 kcal spożyte”, „cel 2000 kcal”, „Zaplanowane 502 kcal. Zostało 1498 kcal do celu (25%).” (procent w dół, `formatPercent(…, "floor")`).
- Po kliknięciu „Zjedzony”: `eaten` = 502,475, więc „502 kcal spożyte”, a wiersz „Spożyte” w tabeli makro: 502 kcal, 47 g, 12 g, 56 g. Zaplanowane bez zmian, bo zjedzony też jest zaplanowany.
- Po kliknięciu „Pomiń”: oba wiersze 0 kcal, komunikat „Zostało 2000 kcal do celu (0%).”.

## Walidacje

| Obiekt / pole                   | Reguła                                                                                         | Komunikat (przykład)                                                                                                  | Typ                               | Miejsce w kodzie                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| Profile.name                    | 1–40 znaków, unikalna bez wielkości liter                                                      | „Profil „X” już istnieje”                                                                                             | blokada                           | `profile.ts`, `profiles.ts#assertNameFree`                 |
| Profile.dailyKcalGoal           | całkowite 800–6000                                                                             | „Cel kcal: od 800 do 6000”                                                                                            | blokada                           | `profile-input.ts`, `profile.ts`                           |
| Szablon posiłków                | 1–8 posiłków, nazwa 1–40, grupa wymagana i istniejąca                                          | „Posiłek 2: wybierz grupę przepisów”                                                                                  | blokada                           | `profile.ts#validDetails`, `profiles.ts#assertGroupsExist` |
| MealTime                        | ANY bez godzin, AT z godziną, RANGE z od < do, 0:00–23:59                                      | „Koniec przedziału musi być później niż początek”                                                                     | blokada                           | `meal-time.ts`, `profile-input.ts`                         |
| DayPlan                         | data RRRR-MM-DD, 1–8 posiłków, pozycje 1..N, znany stan                                        | „Posiłki muszą mieć kolejne pozycje od 1”                                                                             | blokada                           | `day-plan.ts#create`                                       |
| Data planu                      | 1900-01-01 … 2999-12-31                                                                        | „Data poza zakresem planu”                                                                                            | blokada                           | `calendar.ts#isPlanDate`, `day-plan.ts` (core) `planDate`  |
| Wybór przepisu                  | opublikowany i z grupy posiłku                                                                 | „Przepisu „X” nie można wybrać: nie należy do grupy posiłku „Y””                                                      | blokada                           | `DayPlan.chooseRecipe`                                     |
| Stan posiłku: wejście           | `state` i `from` z `MEAL_STATES`, `position` 1–8                                               | „Nie udało się zapisać zmiany. Odśwież stronę.”                                                                       | blokada                           | `changeMealStateInput`, `actions.ts#planActionError`       |
| Stan posiłku: zjedzony          | EATEN tylko z przepisem i tylko dziś albo wstecz                                               | „Posiłek z przyszłego dnia nie może być jeszcze zjedzony”, „Najpierw wybierz przepis, potem oznacz „X” jako zjedzony” | blokada                           | `DayPlan.changeMealState`, `canMarkEatenOn`                |
| DayPlan: niezmiennik stanu      | zjedzony posiłek musi mieć przepis (przy zapisie); odczyt zamienia taki posiłek na zaplanowany | „Posiłek „X” bez przepisu nie może być zjedzony”                                                                      | blokada (zapis), naprawa (odczyt) | `DayPlan.create`, `DayPlan.restore`                        |
| Stan posiłku: równoległa zmiana | stan w bazie równy `from` albo docelowemu                                                      | „Stan posiłku zmienił się w innej karcie. Odśwież stronę.”                                                            | blokada                           | `ChangeMealState.execute`                                  |
| Porcje posiłku w planie         | brak: zawsze 1 porcja (`MEAL_SERVINGS`)                                                        | –                                                                                                                     | –                                 | `day-summary.ts`                                           |

## Czas i współbieżność w planie

- **„Dziś”:** port `Clock` z implementacją `zonedClock(APP_TIME_ZONE)` przez `Intl.DateTimeFormat.formatToParts` (`packages/core/src/application/meal-planning/clock.ts`). Daty są tekstem RRRR-MM-DD, a arytmetyka idzie na północy UTC (`calendar.ts`), więc zmiana czasu nie przesuwa dni.
- **Kontekst z ekranu:** formularze odsyłają `PlanContext` (profil, data, `profileVersion`, `apps/web/src/features/day-plan/plan-context.tsx`), żeby zmiana nie trafiła w inny dzień ani profil niż widoczny.
- **Ponowienie:** `changeDay` łapie pierwszy `ConflictError` i ponawia zmianę raz, bo zmiany planu są bezwzględne („przepis X”, „stan EATEN”), a nie przyrostowe. Dotyczy to też wyścigu o pierwszy zapis dnia (`P2002` na `@@unique([profileId, date])`).
- **Profil:** zapis szablonu z kontrolą wersji (`updatedAt`). Jeśli szablon zmienił się od wyświetlenia, zmiana dnia jest odrzucana, bo „posiłek 2” mógłby być już czymś innym.

## Gdzie w kodzie

| Warstwa    | Pliki                                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ekrany     | `apps/web/src/app/page.tsx`, `apps/web/src/app/posilek/[n]/page.tsx`, `apps/web/src/app/profil/**`, `apps/web/src/features/day-plan/*`, `apps/web/src/features/profile/*`, `apps/web/src/features/recipe-choice/*` |
| Use case'y | `packages/core/src/application/meal-planning/profiles.ts`, `day-plan.ts`, `clock.ts` (moduł `meal-planning-module.ts`: `profiles` 4 operacje, `day` 5)                                                             |
| Domena     | `packages/domain/src/meal-planning/profile.ts`, `meal-time.ts`, `day-plan.ts`, `day-summary.ts`, `kcal-goal.ts`, `calendar.ts`                                                                                     |
| Baza       | `Profile`, `ProfileMeal`, `DayPlan`, `MealSlot`; `prisma-profile-repository.ts`, `prisma-day-plan-repository.ts`                                                                                                   |

## Na rozmowie

- Planowanie tygodnia zamiast „zawsze dziś” to korekta zakresu w trakcie domykania zadania: referencja miała pasek tygodnia, a ludzie planują z wyprzedzeniem ([decyzja 2](../decyzje.md), historia STAR 2 w [rozmowie](../rozmowa.md)).
- Posiłek to zawsze 1 porcja: plan opisuje, co ja zjem. Porcje do gotowania są tylko na ekranie przepisu ([decyzja 9](../decyzje.md)).
- Przyciski stanu wysyłają stan docelowy, nie „przełącz”, więc dwuklik i ponowienie dają ten sam wynik. Stan z ekranu (`from`) odróżnia ponowienie od zmiany z nieaktualnej karty.
- Reguła „przepis tylko z grupy posiłku” jest w domenie, a nie tylko w UI, bo Server Action to publiczny `POST`.
