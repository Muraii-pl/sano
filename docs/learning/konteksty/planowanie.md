# Planowanie: profile, szablon posiłków, plan dnia i lista zakupów

Kontekst `meal-planning` w kodzie: `packages/domain/src/meal-planning`, `packages/core/src/application/meal-planning`. Tylko w web (moduły `profiles`, `day` i `shopping` fasady web, `getWebCore()`). Admin nie widzi profili ani planów.

## Po co

To główna część aplikacji użytkownika. Każdy domownik ma profil z celem kcal i szablonem dnia (np. śniadanie 7–9 z grupy „Śniadania”, obiad 13–15, kolacja). Na ekranie głównym widzi tydzień, wybiera dzień i do każdego posiłku wybiera przepis z grupy tego posiłku. W ciągu dnia oznacza posiłki jako zjedzone albo pominięte, a podsumowanie pokazuje spożyte kalorie na tle celu i to, ile jeszcze zaplanowano.

Do tego kontekstu należy też lista zakupów: z zaplanowanych dni składa jedną listę produktów z sumą ilości, żeby zakupy na tydzień nie wymagały przepisywania składników. Lista jest zapisana w bazie, więc odhaczenia widać na innym telefonie, a właściciel może ją udostępnić drugiemu domownikowi (ADR 010). Kod listy leży w `shopping-list*.ts` w domenie i `shopping-list.ts` w core.

## Reguły

| Reguła                                                                                                                                                                                                                                                       | Dlaczego biznes tego chce                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Przepis wybierany tylko z grupy posiłku, bez przełączania grup. Reguła w domenie (`day-plan.ts`: „…nie należy do grupy posiłku”, lessons 2026-12-02, [decyzja 4](../decyzje.md))                                                                             | Grupa w szablonie to decyzja użytkownika, co je w danym posiłku. Reguła w domenie, bo formularz da się obejść                                    |
| Wybrać można tylko opublikowany przepis (`day-plan.ts`)                                                                                                                                                                                                      | Szkice i archiwum nie trafiają do nowych planów                                                                                                  |
| Przepis, który już jest w posiłku, zostaje, nawet gdy później wypadnie z grupy albo zostanie zarchiwizowany (`day-plan.ts`)                                                                                                                                  | Zmiany w katalogu nie psują zapisanych dni                                                                                                       |
| Nowy dzień powstaje z szablonu przy pierwszej zmianie. Sam podgląd niczego nie zapisuje (ADR 005)                                                                                                                                                            | Brak pustych dni w bazie, a dzień zawsze wygląda jak szablon, dopóki go nie ruszysz                                                              |
| Posiłki dnia mają kopię nazwy, pory i grupy. Zmiana szablonu nie przepisuje zapisanych dni (ADR 005)                                                                                                                                                         | Zmiana nawyków od jutra nie zmienia historii                                                                                                     |
| Posiłek w planie to zawsze 1 porcja przepisu. Liczba porcji jest tylko na ekranie przepisu i niczego nie zapisuje (lessons 2026-12-02, ADR 005 pkt 6, [decyzja 9](../decyzje.md))                                                                            | Użytkownik planuje to, co sam zje. Gotowanie dla kilku osób to osobna sprawa i nie może zawyżać jego makro                                       |
| 1–8 posiłków dziennie, cel kcal 800–6000 (`profile.ts`)                                                                                                                                                                                                      | Granice sensowne dla planu dnia                                                                                                                  |
| „Dziś” liczone w strefie Europe/Warsaw, nie z zegara serwera (ADR 005)                                                                                                                                                                                       | Serwer w kontenerze ma zwykle UTC, a po północy aplikacja nie może pokazywać wczoraj                                                             |
| Planować i zmieniać można dowolny dzień z zakresu 1900–2999, także przeszły (ADR 005 pkt 4, `calendar.ts#isPlanDate`)                                                                                                                                        | Użytkownik planuje z wyprzedzeniem i uzupełnia posiłki, których nie oznaczył w dniu jedzenia                                                     |
| Wybrany dzień obowiązuje tylko w dniu wyboru, potem aplikacja wraca do „dziś” (ADR 005)                                                                                                                                                                      | Na telefonie sesja żyje tygodniami, a następnego ranka użytkownik chce zobaczyć dzisiejszy plan                                                  |
| Zmiana planu trafia w dzień i profil widoczne na ekranie (ADR 005)                                                                                                                                                                                           | Nieaktualna karta przeglądarki nie zmieni innego dnia ani profilu                                                                                |
| Grupy używanej w szablonie nie da się usunąć, a w zapisanym dniu grupa jest tylko odpinana ([przepisy, UC-A6](przepisy.md#uc-a6-słownik-grup-przepisów))                                                                                                     | Szablon musi mieć działającą grupę, a historia nie blokuje porządków w słowniku                                                                  |
| Zjedzony tylko z wybranym przepisem i tylko dziś albo wstecz („Posiłek z przyszłego dnia nie może być jeszcze zjedzony”). Pominięty zawsze. Cofnięcie zawsze, można też wprost zjedzony ↔ pominięty (`day-plan.ts`, ADR 005 pkt 7)                           | „Spożyte” muszą mieć kcal, a jedzenie z przyszłości to błąd. Pominąć można z wyprzedzeniem                                                       |
| Wybór przepisu dla pominiętego posiłku przywraca go do planu, zjedzony zostaje zjedzony (`day-plan.ts`, ADR 005 pkt 7)                                                                                                                                       | Wybór przepisu oznacza, że posiłek jednak będzie. Zmiana przepisu w zjedzonym to korekta tego, co faktycznie zjedzono                            |
| „Spożyte” to suma zjedzonych, „zaplanowane” to wszystko poza pominiętymi, także zjedzone. Cel osiągnięty, gdy różnica po zaokrągleniu do pełnych kcal wynosi 0 (ADR 005 pkt 7, `packages/domain/src/meal-planning/kcal-goal.ts`)                             | Pominięty posiłek nie zawyża planu. Ekran nie pokaże „2000 kcal” i jednocześnie „zostało 1 kcal”                                                 |
| W przyszłym dniu główną liczbą podsumowania zostaje „spożyte” (czyli 0) ([drobne ustalenia](../decyzje.md#drobne-ustalenia))                                                                                                                                 | Jeden układ ekranu dla każdego dnia                                                                                                              |
| Zmiana stanu z nieaktualnej karty przeglądarki odrzucona: „Stan posiłku zmienił się w innej karcie. Odśwież stronę.” (ADR 005, `packages/core/src/application/meal-planning/day-plan.ts`)                                                                    | Klik w starej karcie nie cofnie po cichu zmiany, którą ktoś zrobił gdzie indziej. Dwuklik niczego nie psuje, bo przycisk wysyła stan docelowy    |
| Zjedzony posiłek bez przepisu (przepis usunięty) aplikacja traktuje jak zaplanowany (ADR 005)                                                                                                                                                                | Jeden zły wpis nie blokuje zmian w całym dniu                                                                                                    |
| Karta posiłku i lista wyboru przepisu pokazują miniaturę zdjęcia przepisu (pominięty posiłek w odcieniach szarości, pusty posiłek bez miniatury); przepis bez zdjęcia ma grafikę talerza (decyzja użytkownika, `tasks/todo.md`, [decyzja 13](../decyzje.md)) | Przepisy łatwiej rozpoznać wzrokiem niż po samej nazwie, a plan dnia zostaje czytelny na telefonie                                               |
| Profilu nie da się usunąć, „Zmień profil” tylko zapomina wybór (`apps/web/CLAUDE.md`). Usuwanie z planami jest po MVP                                                                                                                                        | Brak potrzeby w MVP, a usunięcie kasowałoby historię planów                                                                                      |
| **Lista zakupów:** pozycje liczą się z planu właściciela przy każdym odczycie, nie są zapisywane (ADR 010 pkt 2, [decyzja 17](../decyzje.md))                                                                                                                | Plan się zmienia, a kopia pozycji rozjeżdżałaby się z nim. Zmiana planu od razu zmienia listę, bez ręcznego przenoszenia                         |
| Na liście są tylko zaplanowane posiłki z przepisem. Zjedzone, pominięte i puste nie wchodzą, zamienniki też nie (`buildShoppingList`, odpowiedzi użytkownika 2026-12-14 nr 2)                                                                                | Kupuje się to, co jeszcze trzeba ugotować. Zamienniki to podgląd, nie wybór (decyzja 5)                                                          |
| Posiłki bez przepisu i dni bez zapisanego planu nic nie dodają, ale lista pokazuje „N posiłków bez przepisu”, że jest niepełna (`buildShoppingList`)                                                                                                         | Użytkownik ma wiedzieć, że czegoś na liście brakuje, zamiast ufać niepełnej sumie                                                                |
| Domyślnie 1 porcja na zaplanowany posiłek, a porcje do kupienia zmienia się osobno dla każdego przepisu: 0–112, 0 = nie kupuję (`SHOPPING_LIST_MAX_SERVINGS` = 14 dni × 8 posiłków, [decyzja 18](../decyzje.md))                                             | Plan to 1 porcja (decyzja 9), ale gotuje się często na więcej osób. Limit 20 z ekranu przepisu nie pasuje, bo lista sumuje wiele posiłków        |
| Dni listy: „Ten tydzień” (pon–nd), „14 dni” od dnia wybranego w planie albo „Wybrane dni” z tego i następnego tygodnia, najwyżej 14 (`shoppingDays`, odpowiedzi użytkownika nr 1)                                                                            | Zakupy robi się na tydzień albo dwa, a czasem na kilka konkretnych dni. Opcja to tylko skrót, lista zapisuje same daty                           |
| Produkt jest sumą gramów z części głównej i sekcji wszystkich przepisów. Miara domowa tylko wtedy, gdy wszystkie wystąpienia mają tę samą, inaczej same gramy (`buildShoppingList`)                                                                          | Sumy muszą się zgadzać z ekranem przepisu, a „2 łyżki + 1 szklanka” nic nie mówi w sklepie                                                       |
| Jedna bieżąca lista na profil. „Nowa lista” zastępuje poprzednią (bez odhaczeń, porcji i udostępnień) i wymaga zgody z formularza (ADR 010 pkt 1)                                                                                                            | Prostota: jedna lista „na teraz”, bez archiwum, o które nikt nie prosił                                                                          |
| Odhaczenia i ręczne porcje zapisują się w bazie, nie w przeglądarce (decyzja użytkownika 2026-12-14, [decyzja 19](../decyzje.md))                                                                                                                            | Lista ma być widoczna na drugim urządzeniu i u drugiej osoby idącej na zakupy                                                                    |
| Odhaczony produkt zostaje odhaczony, gdy zmieni się jego ilość w planie. Zmiana dni zachowuje porcje i odhaczenia tylko dla przepisów i produktów, które zostają na liście (ADR 010 „Konsekwencje”)                                                          | Odhaczenie to decyzja użytkownika, a oznaczanie „zmieniło się” skomplikowałoby ekran. Zbędne wpisy znikają razem z pozycjami                     |
| Właściciel zmienia wszystko. Osoba z udostępnieniem odhacza i zmienia porcje, ale nie zmienia dni ani udostępnienia i nie usuwa listy. Pozostali nie widzą listy wcale (`accessFor`, ADR 010 pkt 4)                                                          | Zakupy robi się razem, ale o kształcie listy decyduje ten, czyj to plan. Lista niedostępna wygląda jak nieistniejąca, więc nie zdradza istnienia |
| Udostępnienie wskazuje profil (domownika), nie link. Kto działa, zawsze przychodzi z warstwy aplikacji (dziś ciasteczko), nigdy z formularza (lessons 2026-12-14, [decyzja 19](../decyzje.md))                                                               | Logowanie kiedyś dojdzie i ma zmienić tylko źródło tożsamości. Link z tokenem trzeba by wtedy wymienić                                           |
| Zmiany na liście są widoczne na żywo u właściciela i osób z udostępnieniem. Zmiana planu właściciela też odświeża listę (ADR 010 pkt 6, [decyzja 20](../decyzje.md))                                                                                         | Dwie osoby w sklepie nie powinny kupować tego samego dwa razy                                                                                    |
| Dwie równoczesne zmiany listy: konflikt wersji jest ponawiany raz na świeżym stanie (ADR 010 pkt 5)                                                                                                                                                          | Zmiany są bezwzględne („produkt zaznaczony”, „3 porcje”), więc ponowienie jest bezpieczne, a dwóch osób odhaczających naraz nie trzeba blokować  |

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
- Gdzie: `apps/web/src/app/(app)/page.tsx` → `features/profile/profile-chooser.tsx` → `features/profile/actions.ts#selectProfileAction` → `ListProfiles`, `GetProfile` (`packages/core/src/application/meal-planning/profiles.ts`) → `Profile.restore` (mapper).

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
- Gdzie: `apps/web/src/app/(app)/profil/nowy/page.tsx` → `features/profile/profile-form.tsx` (`ProfileFields`, `Select`) → `features/profile/actions.ts#createProfileAction` → `CreateProfile` (`packages/core/src/application/meal-planning/profiles.ts`) → `Profile.create`, `MealTime.of` (`packages/domain/src/meal-planning/profile.ts`, `meal-time.ts`) → `PrismaProfileRepository.save`.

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
- Gdzie: `apps/web/src/app/(app)/profil/page.tsx` → `features/profile/actions.ts#updateProfileAction` → `UpdateProfile` → `Profile.update` → `PrismaProfileRepository.save(profile, expectedVersion)`.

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
- Gdzie: `apps/web/src/app/(app)/page.tsx` → `features/day-plan/selected-day.ts`, `week-bar.tsx`, `day-plan-view.tsx`, `meal-card.tsx`, `day-summary.tsx`, `features/nutrition/nutrition-facts.tsx#MacroFacts`, opakowanie `online-day-plan.tsx` (offline: [UC-W22](../przekrojowe/offline.md#uc-w22-przegląd-planu-przepisu-i-listy-zakupów-bez-sieci)) → `ResolveDay`, `GetWeek`, `GetDayPlan` (`packages/core/src/application/meal-planning/day-plan.ts`) → `DayPlan.fromTemplate`, `summarizeDay`, `compareWithKcalGoal`, `canMarkEatenOn`, `weekOf` (`packages/domain/src/meal-planning/*`).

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
- Gdzie: `apps/web/src/app/(app)/posilek/[n]/page.tsx` → `features/recipe-choice/recipe-choice.tsx`, `choose-recipe-button.tsx` → `features/day-plan/actions.ts#chooseRecipeAction` → `ChooseMealRecipe` (`packages/core/src/application/meal-planning/day-plan.ts`) → `DayPlan.chooseRecipe` (`packages/domain/src/meal-planning/day-plan.ts`) → `PrismaDayPlanRepository.save`. Pełny przepływ z diagramem w [przeglądzie](../przeglad.md#przepływ-żądania-od-kliknięcia-do-bazy).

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
- Gdzie: `apps/web/src/features/day-plan/meal-card.tsx` (slot akcji) → `meal-state-buttons.tsx#MealStateButtons` (formularz z Server Action; przyciski w `meal-state-toggles.tsx`, ten sam komponent używa kolejka offline, [UC-W23](../przekrojowe/offline.md#uc-w23-zmiana-stanu-posiłku-i-odhaczenie-produktu-bez-sieci)) → `actions.ts#changeMealStateAction` → `ChangeMealState` (`packages/core/src/application/meal-planning/day-plan.ts`, wystawiony jako `day.changeState` w `meal-planning-module.ts#createDayPlanning`) → `DayPlan.changeMealState`, `canMarkEatenOn` → `PrismaDayPlanRepository.save`.

### Lista zakupów

Wspólne dla wszystkich przypadków poniżej (ADR 010):

- Akcje listy (`apps/web/src/features/shopping-list/actions.ts`) biorą profil, który działa, **tylko z ciasteczka** `sano-profile` (`actor()`), nigdy z formularza. Brak ciasteczka, nieistniejący profil albo `ZodError` na `profileId` kończą się `redirect("/")` na wybór profilu. Formularz podaje tylko, czego dotyczy zmiana (lista, przepis, produkt, dni), oraz `origin` (identyfikator karty, [odświeżanie na żywo](#odświeżanie-na-żywo-i-współbieżność-listy)).
- Po udanej zmianie akcja robi `refresh()` i zwraca stan „zapisano”, a use case wysyła sygnał do słuchaczy (`publishAfterSave`).
- Błędy: `NotFoundError("Lista zakupów")` (lista nie istnieje albo nie jest dostępna) → „Tej listy już nie ma albo nie jest Ci udostępniona. Odśwież stronę.”. `ZodError` w polach ukrytych (`listId`, `recipeId`, `productId`, `checked`, `selected`) → „Nie udało się zapisać zmiany. Odśwież stronę.”. Reszta przechodzi przez `toFormError` ([przegląd](../przeglad.md#błędy-i-walidacja)). Komunikaty reguł są w [walidacjach](#walidacje).

#### UC-W13. Podgląd listy zakupów

- Aktor: domownik (właściciel listy albo osoba, której ją udostępniono). Cel: zobaczyć, co kupić, na podstawie planu.
- Warunki wstępne: profil wybrany. Listy nie trzeba mieć: wtedy jest formularz nowej listy.
- Scenariusz główny:
  1. `/zakupy` (`apps/web/src/app/(app)/zakupy/page.tsx`) woła `loadCurrentProfile()`. Bez profilu pokazuje `ProfileChooser`.
  2. `resolveSelectedDay()` daje dzień wybrany w planie (zwykle dziś), od którego liczą się opcje dni.
  3. `shopping.get` (`GetShoppingLists`): sprawdza, że profil istnieje (`NotFoundError("Profil")` inaczej), potem równolegle czyta własną listę (`findByOwner`), listy udostępnione profilowi (`findSharedWith`) i wszystkie profile (nazwy).
  4. Dla każdej listy `contentsOf` czyta zapisane plany **właściciela listy** w jej dniach (`dayPlans.findInRange`), a dzień bez zapisu zastępuje podglądem z szablonu (`DayPlan.fromTemplate`, nic się nie zapisuje). Ładuje przepisy i produkty (`loadRecipesFor`) i woła domenowe `buildShoppingList` ([przeliczenie](#pozycje-listy-zakupów-przeliczenie-i-przykład)).
  5. DTO ma `own`, `shared` (lista na właściciela), `days` (opcje dni od wybranego dnia: `week`, `fortnight`, `choosable`) i `otherProfiles` (do udostępniania).
  6. Strona pokazuje `ShoppingListView` dla własnej listy („Twoja lista”) i dla każdej udostępnionej („Lista od: <imię>”): zakres dni (`formatShoppingDays`), „Udostępniona: …” (tylko właściciel), „Produkty” z licznikiem „Kupione N z M” (`aria-live="polite"`) i źródłem pozycji, „Przepisy i porcje do kupienia”. Pozycje są sortowane po nazwie (`localeCompare` „pl”), przepisy też.
  7. Właściciel ma pod listą cztery rozwijane sekcje (`<details>`): „Zmień dni”, „Udostępnij”, „Nowa lista”, „Usuń listę”. Osoba z udostępnieniem ich nie widzi.
- Alternatywy:
  - Brak własnej listy: nagłówek „Nowa lista zakupów” i `DaysForm` (UC-W14).
  - Brak zaplanowanych posiłków z przepisem w dniach listy: „W tych dniach nie ma zaplanowanych posiłków z przepisem. Wybierz przepisy w planie dnia, a lista uzupełni się sama.”.
  - Wszystkie przepisy mają 0 porcji: „Wszystkie przepisy mają 0 porcji: nic do kupienia.”.
  - Są zaplanowane posiłki bez przepisu (także w dniach bez zapisanego planu): „N posiłków bez przepisu w tych dniach: lista jest niepełna.” (`formatCount`).
  - Pozycja z jednego przepisu pokazuje jego nazwę, z kilku: rozwijane „N przepisy” z gramami z każdego (`<details>`, działa bez JS).
  - Właściciel udostępnionej listy zniknął między odczytami: lista jest pomijana (kaskada usunie ją w bazie).
- Wynik: brak zmiany stanu.
- Gdzie: `apps/web/src/app/(app)/zakupy/page.tsx` → `features/shopping-list/online-shopping-list.tsx` (widok wspólny `shopping-list-view.tsx`) → `getWebCore().shopping.get` → `GetShoppingLists` (`packages/core/src/application/meal-planning/shopping-list.ts`) → `buildShoppingList` (`packages/domain/src/meal-planning/shopping-list-contents.ts`), `shoppingDays`, `choosableShoppingDays` (`shopping-list.ts`).

#### UC-W14. Utworzenie listy zakupów („Nowa lista”)

- Aktor: domownik. Cel: zrobić listę z zaplanowanych dni.
- Warunki wstępne: profil wybrany. Gdy ma już listę, „Nowa lista” ją zastępuje.
- Scenariusz główny:
  1. `DaysForm` (`shopping-forms.tsx`) w trybie `create` (brak listy) albo `replace` („Nowa lista” pod własną listą, przycisk „Zastąp listę” w wariancie `danger` i ukryte `replace=true`). Ukryte pole `selected` to dzień z planu.
  2. Lista „Dni listy” (`Select`, `size="lg"`): „Ten tydzień (pon–nd)”, „14 dni (od wybranego dnia)”, „Wybrane dni”. Dla „Wybrane dni” pojawia się siatka 14 dni (ten i następny tydzień, przyciski `aria-pressed`) i ukryte pola `dates`.
  3. `createShoppingListAction` → `shopping.create` (`CreateShoppingList`): zod (`createShoppingListInput`), profil istnieje, `datesFrom` zamienia opcję na daty (`shoppingDays`).
  4. Bieżąca lista (`findByOwner`): gdy istnieje, a nie ma zgody `replace`, błąd. Gdy jest zgoda, `current.assertCanDelete(actor)`.
  5. `ShoppingList.start` (nowy UUID, bez porcji, odhaczeń i udostępnień), `shoppingLists.save(list, current)`: w jednej transakcji usuwa starą (z kontrolą wersji) i tworzy nową.
  6. Sygnał do właściciela i do wszystkich, którym poprzednia lista była udostępniona (tracą ją).
- Błędy i alternatywy:
  - Zła opcja: „Wybierz dni listy”. „Wybrane dni” bez dni: „Zaznacz co najmniej jeden dzień” (pole `dates`).
  - Dzień spoza dwóch tygodni: „Dnia RRRR-MM-DD nie można wybrać: tylko ten i następny tydzień”.
  - Lista już istnieje, a `replace` nie przyszło (np. druga karta utworzyła ją w międzyczasie): „Masz już listę zakupów. Odśwież stronę.”.
  - Dwie karty tworzą listę naraz: unikalność `profileId` w bazie (`P2002`) → „Lista zakupów zmieniła się w międzyczasie. Odśwież stronę.”.
- Wynik: wiersz `ShoppingList` z `dates` (`DATE[]`), poprzednia lista i jej dzieci usunięte. Strona odświeża się, a `ShoppingListView` ma `key` z id listy, więc formularze wracają do stanu początkowego.
- Gdzie: `shopping-forms.tsx#DaysForm` → `actions.ts#createShoppingListAction` → `CreateShoppingList` → `ShoppingList.start`, `shoppingDays` (`packages/domain/src/meal-planning/shopping-list.ts`) → `PrismaShoppingListRepository.save`.

#### UC-W15. Zmiana dni listy

- Aktor: właściciel listy. Cel: przesunąć listę na inne dni bez zaczynania od zera.
- Warunki wstępne: własna lista. Osoba z udostępnieniem tej opcji nie widzi, a wysłane wprost żądanie odrzuca domena.
- Scenariusz główny:
  1. „Zmień dni” → `DaysForm` w trybie `change` (z `listId`). Formularz startuje od „Ten tydzień”, a gdy dni listy są inne, od „Wybrane dni” z jej dniami. Ma `key` z id i dni listy, więc po zmianie listy (także przez drugą kartę) pokazuje stan z serwera.
  2. `changeShoppingDaysAction` → `shopping.changeDays` (`ChangeShoppingDays`): zod, `datesFrom`.
  3. `changeList` (wspólny szkielet zmian listy, [współbieżność](#odświeżanie-na-żywo-i-współbieżność-listy)) czyta listę z kontrolą dostępu.
  4. Use case liczy, co zostanie na liście z nowych dni **bez ręcznych porcji**: kopia listy z nowymi dniami i pustymi porcjami → `contentsOf`. Dzięki temu przepis ustawiony na 0 porcji zostaje na liście, a jego odhaczenia nie giną.
  5. `list.changeDates(actor, dates, { recipeIds, productIds })`: tylko właściciel. Ręczne porcje zostają dla przepisów z nowych dni, odhaczenia dla produktów z nowych dni, reszta znika.
  6. Zapis i sygnał do właściciela.
- Błędy: osoba z udostępnieniem: „Dni listy zmienia tylko jej właściciel”. Reszta jak w UC-W14 (opcja, dni).
- Wynik: nowe `dates`, przycięte porcje i odhaczenia.
- Gdzie: `shopping-forms.tsx#DaysForm` → `actions.ts#changeShoppingDaysAction` → `ChangeShoppingDays` → `ShoppingList.changeDates`.

#### UC-W16. Porcje przepisu do kupienia

- Aktor: właściciel albo osoba z udostępnieniem. Cel: kupić składniki na tyle porcji, ile faktycznie się ugotuje (np. obiad dla czterech osób).
- Warunki wstępne: przepis jest na liście (ma zaplanowany posiłek w dniach listy).
- Scenariusz główny:
  1. W „Przepisy i porcje do kupienia” każdy przepis ma przyciski − / + (`ServingsControl`) i liczbę porcji. Domyślnie tyle, ile zaplanowanych posiłków („3 posiłki w planie”). Po zmianie podpis to „Z planu: 3 posiłki”, a pod spodem „Przywróć porcje z planu (3)”. Dla 0: „Nie kupuję”.
  2. Przycisk wysyła wartość docelową (`name="servings" value=<cel>`), więc dwuklik daje ten sam wynik. Przycisk jest wyłączony poza zakresem 0–112 (limit z `SHOPPING_LIST_MAX_SERVINGS`, przekazany do klienta jako prop, bo `@sano/core` ma `server-only`).
  3. `setShoppingServingsAction` → `shopping.setServings` (`SetShoppingServings`): zod (`z.coerce.number().int().min(0).max(112)`), potem `changeList`: przelicza zawartość listy i sprawdza, że przepis jest wśród `contents.recipes` (Server Action to publiczny endpoint). `list.setServings` wymaga co najmniej udostępnienia.
  4. „Przywróć” wysyła `reset=true` → `shopping.resetServings`: usuwa wpis z mapy porcji (nieznany przepis niczego nie zmienia).
- Błędy: „Porcje: liczba całkowita”, „Porcje: od 0 do 112”, „Tego już nie ma na liście (zmienił się plan). Odśwież stronę.” (przepis wypadł z planu), „Nie masz dostępu do tej listy zakupów” (domena, gdy ktoś ominie sprawdzenie dostępu).
- Wynik: wiersz `ShoppingListRecipe` (lista, przepis, porcje). Pozycje liczą się od nowa, a przepis z 0 porcji zostaje na liście, ale nic nie dodaje.
- Gdzie: `shopping-forms.tsx#ServingsControl` → `actions.ts#setShoppingServingsAction` → `SetShoppingServings`, `ResetShoppingServings` → `ShoppingList.setServings`, `resetServings`.

#### UC-W17. Odhaczanie produktów

- Aktor: właściciel albo osoba z udostępnieniem. Cel: zaznaczać w sklepie, co już w koszyku.
- Scenariusz główny:
  1. Pozycja to przełącznik (`ItemToggle`, `aria-pressed`) z nazwą i ilością. Stan zmienia się od razu (`useOptimistic`), bo w sklepie liczy się szybkość; zapis wysyła stan docelowy (`checked=<!obecny>`).
  2. `setShoppingCheckedAction` → `shopping.setChecked` (`SetShoppingChecked`): przy zaznaczaniu sprawdza, że produkt jest wśród pozycji listy. Odznaczyć można zawsze (także produkt, który wypadł z planu).
  3. `list.setChecked` → zapis → sygnał.
  4. „Wyczyść zaznaczenia” (widoczne, gdy coś jest zaznaczone) → `shopping.clearChecked` → `list.clearChecked`: pusty zbiór odhaczeń.
- Błędy: „Tego już nie ma na liście (zmienił się plan). Odśwież stronę.”. Po błędzie stan optymistyczny wraca do stanu z serwera, a pod pozycją pojawia się komunikat (`role="alert"`).
- Wynik: wiersze `ShoppingListCheck`. Odhaczony produkt **zostaje odhaczony, gdy zmieni się jego ilość** w planie (bez oznaczenia „zmieniło się”).
- Gdzie: `shopping-forms.tsx#ItemToggle` (przycisk `shopping-items.tsx#ItemCheckButton`), `shopping-forms.tsx#ListActionButton` → `actions.ts#setShoppingCheckedAction`, `clearShoppingCheckedAction` → `SetShoppingChecked`, `ClearShoppingChecked` → `ShoppingList.setChecked`, `clearChecked`.

#### UC-W18. Udostępnienie listy innemu profilowi

- Aktor: właściciel listy. Cel: żeby druga osoba widziała listę w swojej zakładce „Zakupy”, odhaczała i zmieniała porcje.
- Scenariusz główny:
  1. „Udostępnij” → `ShareForm` z `MultiSelect` (pole `profileIds`, wartość początkowa to obecne udostępnienia). Wysyłany jest **pełny zbiór**: odznaczenie odbiera dostęp, pusty zbiór („Nikomu”) odbiera wszystkim.
  2. `shareShoppingListAction` → `shopping.share` (`ShareShoppingList`): zod (do 100 identyfikatorów), sprawdza, że wszystkie profile istnieją.
  3. `changeList` → `list.shareWith(actor, zbiór)` (tylko właściciel; właściciela na liście nie ma sensu udostępniać).
  4. Po zapisie sygnał dostają profile, którym dostęp się zmienił (różnica zbiorów przed i po): dostali albo stracili listę, więc ich strumień musi przeliczyć, czyich list słuchać.
- Błędy: „Jednego z wybranych profili już nie ma. Odśwież stronę.” (pole `profileIds`), „Listę udostępnia tylko jej właściciel”, „Nie można udostępnić listy jej właścicielowi”. Gdy nie ma innych profili: „Nie ma innych profili, którym można ją udostępnić.”.
- Wynik: wiersze `ShoppingListShare`. Bez logowania to wygoda, nie zabezpieczenie ([przegląd](../przeglad.md#konsekwencje-braku-logowania)).
- Gdzie: `shopping-forms.tsx#ShareForm` → `actions.ts#shareShoppingListAction` → `ShareShoppingList` → `ShoppingList.shareWith`.

#### UC-W19. Usunięcie listy zakupów

- Aktor: właściciel. Cel: pozbyć się listy bez zakładania nowej.
- Scenariusz: „Usuń listę” → przycisk „Usuń listę zakupów” (wariant `danger`, bez osobnego potwierdzenia, bo jest ukryty w rozwijanej sekcji) → `deleteShoppingListAction` → `shopping.delete` (`DeleteShoppingList`): `findAccessible`, `list.assertCanDelete(actor)`, `shoppingLists.delete` (z kontrolą wersji), sygnał do właściciela i wszystkich z udostępnieniem.
- Błędy: osoba z udostępnieniem (żądanie wprost): „Listę usuwa tylko jej właściciel”. Lista zmieniona w międzyczasie: „Lista zakupów zmieniła się w międzyczasie. Odśwież stronę.”.
- Wynik: wiersz `ShoppingList` i jego dzieci (porcje, odhaczenia, udostępnienia) usunięte kaskadą. Strona wraca do formularza „Nowa lista zakupów”.
- Gdzie: `online-shopping-list.tsx` → `actions.ts#deleteShoppingListAction` → `DeleteShoppingList` → `ShoppingList.assertCanDelete` → `PrismaShoppingListRepository.delete`.

#### UC-W20. Odświeżanie listy na żywo (SSE)

- Aktor: domownik z otwartą stroną `/zakupy` (system działa w tle). Cel: widzieć odhaczenia i zmiany drugiej osoby bez przeładowania.
- Warunki wstępne: profil wybrany, strona listy otwarta.
- Scenariusz główny:
  1. `LiveRefresh` (komponent klienta) otwiera `EventSource("/zakupy/zdarzenia?karta=<origin>")` po tym, jak `TabOriginProvider` nada karcie identyfikator.
  2. Route Handler `GET /zakupy/zdarzenia` (`apps/web/src/app/(app)/zakupy/zdarzenia/route.ts`) woła `shoppingEventsResponse`: profil z ciasteczka, sprawdzenie, że istnieje. Brak profilu: odpowiedź 401 „Wybierz profil” (`EventSource` wtedy nie łączy się ponownie).
  3. Strumień (`text/event-stream`) zaczyna się od `retry: 3000`, potem co 25 s wysyła komentarz `: ping` (żeby proxy `tailscale serve` nie zamknęło ciszy). `shopping.watch` (`WatchShoppingLists`) rejestruje słuchacza, który wysyła `event: change` bez danych.
  4. Przy `change` strona czeka 300 ms (jedno odświeżenie dla serii zmian) i woła `router.refresh()`: Server Component czyta listę od nowa przez UC-W13, z kontrolą dostępu.
  5. Sygnał z tej samej karty (`origin` w powiadomieniu równy `?karta=`) jest pomijany, bo akcja i tak odświeża stronę.
  6. Po zerwaniu połączenia `EventSource` łączy się sam po 3 s i po ponownym otwarciu strona się odświeża (zmiany z przerwy mogły przepaść). Pierwsze otwarcie niczego nie odświeża.
  7. Zamknięcie strony (`abort`) sprząta słuchacza i timer.
- Wynik: brak zapisu. Szczegóły kanału i ponownego łączenia: [odświeżanie na żywo](#odświeżanie-na-żywo-i-współbieżność-listy).
- Gdzie: `features/shopping-list/live-refresh.tsx`, `tab-origin.tsx` → `app/(app)/zakupy/zdarzenia/route.ts` → `features/shopping-list/events-stream.ts#shoppingEventsResponse` → `WatchShoppingLists` → `PostgresShoppingListEvents` (`packages/core/src/infrastructure/postgres-shopping-list-events.ts`).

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

Makro posiłku to `scaleRecipe(przepis, MEAL_SERVINGS).totalNutrition`, czyli zawsze 1 porcja, ze składników części głównej i wszystkich sekcji przepisu (sos, dip), bez zamienników (`MEAL_SERVINGS = Servings.of(1)` w `summarizeDay`, `packages/domain/src/meal-planning/day-summary.ts`). Sumy po stanach liczy wydzielona `totalsByState` (ta sama funkcja w widoku offline, który po zmianie stanu przelicza dzień w telefonie: `withOfflineChanges`). Algorytm przeliczenia jest opisany w [przepisach](przepisy.md#przeliczanie-porcji-i-makro). Suma dnia: `planned` bez pominiętych, `eaten` tylko zjedzone. Porównania z celem liczy `compareWithKcalGoal` (UNDER / MET / OVER) dwa razy: `plannedVsGoal` i `eatenVsGoal`.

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

| Obiekt / pole                    | Reguła                                                                                         | Komunikat (przykład)                                                                                                                                                                         | Typ                               | Miejsce w kodzie                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------- |
| Profile.name                     | 1–40 znaków, unikalna bez wielkości liter                                                      | „Profil „X” już istnieje”                                                                                                                                                                    | blokada                           | `profile.ts`, `profiles.ts#assertNameFree`                           |
| Profile.dailyKcalGoal            | całkowite 800–6000                                                                             | „Cel kcal: od 800 do 6000”                                                                                                                                                                   | blokada                           | `profile-input.ts`, `profile.ts`                                     |
| Szablon posiłków                 | 1–8 posiłków, nazwa 1–40, grupa wymagana i istniejąca                                          | „Posiłek 2: wybierz grupę przepisów”                                                                                                                                                         | blokada                           | `profile.ts#validDetails`, `profiles.ts#assertGroupsExist`           |
| MealTime                         | ANY bez godzin, AT z godziną, RANGE z od < do, 0:00–23:59                                      | „Koniec przedziału musi być później niż początek”                                                                                                                                            | blokada                           | `meal-time.ts`, `profile-input.ts`                                   |
| DayPlan                          | data RRRR-MM-DD, 1–8 posiłków, pozycje 1..N, znany stan                                        | „Posiłki muszą mieć kolejne pozycje od 1”                                                                                                                                                    | blokada                           | `day-plan.ts#create`                                                 |
| Data planu                       | 1900-01-01 … 2999-12-31                                                                        | „Data poza zakresem planu”                                                                                                                                                                   | blokada                           | `calendar.ts#isPlanDate`, `day-plan.ts` (core) `planDate`            |
| Wybór przepisu                   | opublikowany i z grupy posiłku                                                                 | „Przepisu „X” nie można wybrać: nie należy do grupy posiłku „Y””                                                                                                                             | blokada                           | `DayPlan.chooseRecipe`                                               |
| Stan posiłku: wejście            | `state` i `from` z `MEAL_STATES`, `position` 1–8                                               | „Nie udało się zapisać zmiany. Odśwież stronę.”                                                                                                                                              | blokada                           | `changeMealStateInput`, `actions.ts#planActionError`                 |
| Stan posiłku: zjedzony           | EATEN tylko z przepisem i tylko dziś albo wstecz                                               | „Posiłek z przyszłego dnia nie może być jeszcze zjedzony”, „Najpierw wybierz przepis, potem oznacz „X” jako zjedzony”                                                                        | blokada                           | `DayPlan.changeMealState`, `canMarkEatenOn`                          |
| DayPlan: niezmiennik stanu       | zjedzony posiłek musi mieć przepis (przy zapisie); odczyt zamienia taki posiłek na zaplanowany | „Posiłek „X” bez przepisu nie może być zjedzony”                                                                                                                                             | blokada (zapis), naprawa (odczyt) | `DayPlan.create`, `DayPlan.restore`                                  |
| Stan posiłku: równoległa zmiana  | stan w bazie równy `from` albo docelowemu                                                      | „Stan posiłku zmienił się w innej karcie. Odśwież stronę.”                                                                                                                                   | blokada                           | `ChangeMealState.execute`                                            |
| Porcje posiłku w planie          | brak: zawsze 1 porcja (`MEAL_SERVINGS`)                                                        | –                                                                                                                                                                                            | –                                 | `day-summary.ts`                                                     |
| Lista: opcja dni                 | jedna z `WEEK`, `FORTNIGHT`, `CHOSEN`                                                          | „Wybierz dni listy”                                                                                                                                                                          | blokada                           | `shopping-list.ts` (core) `daysInput`, `shoppingDays`                |
| Lista: dni                       | 1–14 różnych dni, każdy z zakresu planu; „Wybrane dni” tylko z tego i następnego tygodnia      | „Zaznacz co najmniej jeden dzień”, „Dnia RRRR-MM-DD nie można wybrać: tylko ten i następny tydzień”, „Lista zakupów może mieć najwyżej 14 dni”                                               | blokada                           | `datesFrom`, `shoppingDays`, `ShoppingList.create`                   |
| Lista: porcje przepisu           | liczba całkowita 0–112 (`SHOPPING_LIST_MAX_SERVINGS` = 14 × 8)                                 | „Porcje: liczba całkowita”, „Porcje: od 0 do 112”                                                                                                                                            | blokada                           | `setShoppingServingsInput`, `ShoppingList.create`                    |
| Lista: przepis i produkt         | porcje i zaznaczenie tylko dla przepisu i produktu, które są na liście; odznaczyć można zawsze | „Tego już nie ma na liście (zmienił się plan). Odśwież stronę.”                                                                                                                              | blokada                           | `SetShoppingServings`, `SetShoppingChecked`                          |
| Lista: nowa lista                | zastąpienie bieżącej tylko za zgodą z formularza (`replace`)                                   | „Masz już listę zakupów. Odśwież stronę.”                                                                                                                                                    | blokada                           | `CreateShoppingList`                                                 |
| Lista: dostęp                    | właściciel: wszystko; udostępnienie: odhaczanie i porcje; inny profil: lista „nie istnieje”    | „Tej listy już nie ma albo nie jest Ci udostępniona. Odśwież stronę.”, „Dni listy zmienia tylko jej właściciel”, „Listę udostępnia tylko jej właściciel”, „Listę usuwa tylko jej właściciel” | blokada                           | `findAccessible`, `ShoppingList.accessFor`, `require`                |
| Lista: udostępnienie             | istniejące profile, bez właściciela                                                            | „Jednego z wybranych profili już nie ma. Odśwież stronę.”, „Nie można udostępnić listy jej właścicielowi”                                                                                    | blokada                           | `ShareShoppingList`, `ShoppingList.create` (`validRest`)             |
| Lista: pola ukryte               | `listId`, `recipeId`, `productId` to UUID, `checked` to wartość logiczna, `selected` to data   | „Nie udało się zapisać zmiany. Odśwież stronę.”                                                                                                                                              | blokada                           | `actions.ts#shoppingError`                                           |
| Lista: równoległa zmiana         | wersja listy (`updatedAt`) zgodna z odczytem, po jednym ponowieniu                             | „Lista zakupów zmieniła się w międzyczasie. Odśwież stronę.”                                                                                                                                 | blokada                           | `prisma-shopping-list-repository.ts#bumpVersion`                     |
| Lista: ostrzeżenie o niepełności | posiłki zaplanowane bez przepisu (także dni bez zapisanego planu)                              | „N posiłków bez przepisu w tych dniach: lista jest niepełna.”                                                                                                                                | ostrzeżenie (lista się liczy)     | `buildShoppingList` (`mealsWithoutRecipe`), `shopping-list-view.tsx` |

## Czas i współbieżność w planie

- **„Dziś”:** port `Clock` z implementacją `zonedClock(APP_TIME_ZONE)` przez `Intl.DateTimeFormat.formatToParts` (`packages/core/src/application/meal-planning/clock.ts`). Daty są tekstem RRRR-MM-DD, a arytmetyka idzie na północy UTC (`calendar.ts`), więc zmiana czasu nie przesuwa dni.
- **Kontekst z ekranu:** formularze odsyłają `PlanContext` (profil, data, `profileVersion`, `apps/web/src/features/day-plan/plan-context.tsx`), żeby zmiana nie trafiła w inny dzień ani profil niż widoczny.
- **Ponowienie:** `changeDay` łapie pierwszy `ConflictError` i ponawia zmianę raz, bo zmiany planu są bezwzględne („przepis X”, „stan EATEN”), a nie przyrostowe. Dotyczy to też wyścigu o pierwszy zapis dnia (`P2002` na `@@unique([profileId, date])`).
- **Lista zakupów:** udany zapis planu dnia (`changeDay`) wysyła sygnał do słuchaczy listy tego profilu (`publishAfterSave`), bo lista liczy się z planu. Szczegóły: [odświeżanie na żywo i współbieżność listy](#odświeżanie-na-żywo-i-współbieżność-listy).
- **Profil:** zapis szablonu z kontrolą wersji (`updatedAt`). Jeśli szablon zmienił się od wyświetlenia, zmiana dnia jest odrzucana, bo „posiłek 2” mógłby być już czymś innym.

## Pozycje listy zakupów: przeliczenie i przykład

Pozycje nie są zapisane w bazie: `buildShoppingList` (`packages/domain/src/meal-planning/shopping-list-contents.ts`) liczy je przy każdym odczycie z planu właściciela, więc zmiana planu od razu zmienia listę (ADR 010 pkt 2).

1. Z planów w dniach listy bierze tylko posiłki w stanie `PLANNED`. Zjedzony i pominięty nie wchodzą. Posiłek z przepisem zwiększa `plannedMeals` tego przepisu. Posiłek bez przepisu (albo z przepisem, którego nie ma już w bazie) zwiększa `mealsWithoutRecipe`. Dzień bez zapisanego planu to podgląd z szablonu: jego posiłki nie mają przepisów, więc wszystkie liczą się do `mealsWithoutRecipe`.
2. Porcje przepisu: ręczne z listy (`servings`) albo `plannedMeals`, czyli 1 porcja na posiłek (`MEAL_SERVINGS`). Przepis bez wpisu ręcznego ma tyle porcji, ile posiłków w dniach listy.
3. Przepis jest przeliczany `scaleRecipe` na **1 porcję** i mnożony przez porcje do kupienia (`grams.multiply(servings)`). Składniki części głównej i wszystkich sekcji idą razem, zamienniki nie wchodzą. Przepis z 0 porcji nic nie dodaje, ale zostaje na liście przepisów.
4. Gramy sumują się po produkcie z wszystkich przepisów. Dla każdej pozycji domena zapamiętuje, z którego przepisu i ile gramów pochodzi (`sources`).
5. Miara domowa jest tylko wtedy, gdy **każdy** wiersz tego produktu (w każdym przepisie i sekcji) ma tę samą miarę. Gdy miary się różnią albo któryś wiersz jej nie ma, pozycja ma same gramy. Ilość miary to `gramy / waga miary`, bez zaokrągleń.
6. Zaokrąglenia tylko przy wyświetlaniu, tak jak na ekranie przepisu: pozycja używa `formatIngredientAmount` z `@sano/core/format`, więc gramy są pełne („240 g”), a miara jest zaokrąglana do 0,5 i nigdy poniżej 0,5 (`formatMeasure`). Przykład: 240 g kaszy bulgur przy miarze „szklanka” (180 g) to 1,33 szklanki, a na liście „1,5 x szklanka (240 g)”. Gramy źródeł w rozwijanej liście przepisów też idą przez `formatGrams`.

### Przykład z seeda: lista profilu „Domowy”

Seed (`packages/db/prisma/seed.ts`) tworzy dla bieżącego tygodnia plan profilu „Domowy” i listę na cały tydzień (pon–nd). Posiłki dnia: śniadanie, obiad, przekąska, kolacja.

| Dzień  | Śniadanie                                                                   | Obiad  | Przekąska    | Kolacja      |
| ------ | --------------------------------------------------------------------------- | ------ | ------------ | ------------ |
| pon    | Owsianka                                                                    | Bulgur | bez przepisu | Jajecznica   |
| wt     | Jajecznica                                                                  | Bulgur | bez przepisu | bez przepisu |
| śr     | Owsianka                                                                    | Bulgur | bez przepisu | bez przepisu |
| czw–nd | dni bez zapisanego planu (podgląd z szablonu, 4 posiłki bez przepisu każdy) |        |              |              |

- `plannedMeals`: Bulgur 3, Jajecznica 2, Owsianka 2. Posiłków bez przepisu: 5 (pon–śr) + 16 (czw–nd) = **21**. Na ekranie: „21 posiłków bez przepisu w tych dniach: lista jest niepełna.”.
- Seed ustawia ręcznie **4 porcje bulguru** (zamiast 3) i odhacza banana. Przepis Bulgur ma `baseServings` 2, więc 1 porcja to `ratio` 0,5. Podpis przy bulgurze: „Z planu: 3 posiłki” i przycisk „Przywróć porcje z planu (3)”.

Wybrane pozycje (gramy z 1 porcji przepisu × porcje do kupienia):

| Pozycja          | Obliczenie                                                                   | Gramy | Na liście                                                       | Źródła                                   |
| ---------------- | ---------------------------------------------------------------------------- | ----- | --------------------------------------------------------------- | ---------------------------------------- |
| Banan            | Owsianka 120 g × 2                                                           | 240   | „2 x sztuka (240 g)”, odhaczony                                 | Owsianka                                 |
| Cukinia          | Bulgur 150 g × 4                                                             | 600   | „2 x sztuka (600 g)”                                            | Bulgur                                   |
| Filet z indyka   | Bulgur 150 g × 4 (bez miary domowej)                                         | 600   | „600 g”                                                         | Bulgur                                   |
| Kasza bulgur     | Bulgur 60 g × 4 = 1,33 szklanki                                              | 240   | „1,5 x szklanka (240 g)”                                        | Bulgur                                   |
| Jogurt naturalny | sos Bulgur 75 g × 4                                                          | 300   | „15 x łyżka (300 g)”                                            | Bulgur                                   |
| Oliwa z oliwek   | Bulgur: główna 5 g + sos 2,5 g = 7,5 g × 4 = 30 g; Jajecznica 5 g × 2 = 10 g | 40    | „8 x łyżeczka (40 g)” (wszystkie wiersze mają miarę „łyżeczka”) | 2 przepisy: Bulgur 30 g, Jajecznica 10 g |
| Jajko            | Jajecznica 110 g × 2                                                         | 220   | „4 x sztuka (220 g)”                                            | Jajecznica                               |
| Pomidor          | Jajecznica 160 g × 2                                                         | 320   | „2 x sztuka (320 g)”                                            | Jajecznica                               |

Pozycji jest 14 (oliwa występuje w dwóch przepisach i liczy się raz), a licznik pokazuje „Kupione 1 z 14”. Gdyby bulgur miał domyślne 3 porcje, oliwa miałaby 32,5 g (22,5 + 10), a cukinia 450 g. Gdy jeden z posiłków z Owsianką zostanie oznaczony jako zjedzony, przepis zostaje z 1 posiłkiem (banan 120 g), a odhaczenie banana zostaje.

## Uprawnienia do listy zakupów

Uprawnienia sprawdza agregat `ShoppingList` (`accessFor`, `require`), nie formularz. Każdy use case dostaje profil, który działa (dziś z ciasteczka, po dodaniu logowania z sesji), a lista niedostępna dla profilu wygląda jak nieistniejąca (`NotFoundError`).

| Operacja                                  | Właściciel | Osoba z udostępnieniem       | Inny profil              |
| ----------------------------------------- | ---------- | ---------------------------- | ------------------------ |
| Zobaczyć listę (UC-W13)                   | tak        | tak („Lista od: …”)          | nie (lista nie istnieje) |
| Odhaczać, wyczyścić zaznaczenia (UC-W17)  | tak        | tak                          | nie                      |
| Zmieniać porcje, „Przywróć” (UC-W16)      | tak        | tak                          | nie                      |
| Zmienić dni (UC-W15)                      | tak        | nie                          | nie                      |
| Udostępniać (UC-W18)                      | tak        | nie                          | nie                      |
| „Nowa lista” i usunięcie (UC-W14, UC-W19) | tak        | nie (może mieć własną listę) | nie                      |

Osoba z udostępnieniem widzi `sharedWith` jako pustą listę (DTO ujawnia ją tylko właścicielowi). Własna lista i listy udostępnione to dwie osobne rzeczy na jednej stronie: profil może mieć własną listę i jednocześnie widzieć cudze.

## Zapis listy w bazie

Cztery tabele w migracji `20261214094037_shopping_lists` (`packages/db/prisma/schema.prisma`): `ShoppingList` (id, `profileId` **unikalne**, `dates DATE[]`, `createdAt`, `updatedAt` jako wersja), `ShoppingListRecipe` (ręczne porcje, klucz `listId + recipeId`), `ShoppingListCheck` (odhaczony produkt, `listId + productId`) i `ShoppingListShare` (udostępnienie, `listId + profileId`). Unikalny `profileId` wymusza jedną bieżącą listę na profil. Wszystkie klucze obce mają `onDelete: Cascade`: usunięcie profilu, przepisu albo produktu sprząta porcje, odhaczenia i udostępnienia.

`PrismaShoppingListRepository.save` (`packages/core/src/infrastructure/prisma/prisma-shopping-list-repository.ts`):

- lista już zapisana: w transakcji `updateMany where { id, updatedAt: wersja }` (`bumpVersion`), `count === 0` to `ConflictError`; potem zapis dni i **zastąpienie dzieci w całości** (`deleteMany` + `createMany` dla porcji, odhaczeń i udostępnień), bo są małe;
- lista nowa: opcjonalnie najpierw usunięcie poprzedniej z kontrolą wersji (`deleteVersion`), potem `create`. Duplikat `profileId` (`P2002`, np. „Nowa lista” w dwóch kartach naraz) to ten sam `ConflictError`;
- `delete`: usunięcie z kontrolą wersji.

Mapper (`mappers.ts#toShoppingList`, `shoppingListChildren`) odtwarza agregat przez `ShoppingList.restore`, które sprawdza tylko to, bez czego lista nie ma sensu (daty kalendarza, porcje jako liczby całkowite ≥ 0), bez limitów, które mogą się zmienić (liczba dni, 112 porcji).

## Odświeżanie na żywo i współbieżność listy

**Zmiany bezwzględne i ponowienie.** Wszystkie zmiany listy idą przez `changeList` (`shopping-list.ts` w core): czyta listę z kontrolą dostępu, liczy zmianę, zapisuje z kontrolą wersji. Zmiany są bezwzględne („produkt zaznaczony”, „3 porcje”), więc pierwszy `ConflictError` (np. dwie osoby odhaczają w tej samej chwili) jest ponawiany raz na świeżym stanie. Po drugim konflikcie użytkownik widzi „Lista zakupów zmieniła się w międzyczasie. Odśwież stronę.”. Powiadomienie wychodzi dopiero po udanym zapisie, poza pętlą ponowień.

**Kto jest kluczem.** Port `ShoppingListEvents` (`packages/core/src/application/shopping-list-events.ts`: `publish(profileId, origin?)`, `subscribe(profileIds, onChange)`) wysyła sygnał „odśwież” na kanał **profilu**: właściciela listy (zmiana listy i zmiana planu dnia właściciela to ten sam sygnał, bo lista liczy się z jego planu: `changeDay` w `day-plan.ts` woła `publishAfterSave`) albo odbiorcy, który listę dostał albo stracił (udostępnienie, „Nowa lista”, usunięcie). Sygnał nie niesie danych. `publishAfterSave` loguje błąd wysyłki i go nie rzuca, bo zapis już się udał.

**Kogo słuchać.** `WatchShoppingLists` (`shopping.watch`) subskrybuje własny kanał profilu i kanały właścicieli list udostępnionych temu profilowi. Sygnał na własnym kanale najpierw przelicza, których właścicieli słuchać (nowa subskrypcja przed wypisaniem starej, bez okna bez słuchacza), a potem przekazuje sygnał dalej. Dlatego pierwsze udostępnienie też dociera na żywo.

**Pomijanie własnej karty.** Karta ma `origin` (`TabOriginProvider`: czas i losowy ciąg, ustawiane po montażu, bez `crypto.randomUUID`, które wymaga HTTPS). Każdy formularz listy wysyła go w ukrytym polu (`OriginField`), a powiadomienie niesie go dalej. Strumień karty z tym samym `?karta=` pomija sygnał (`if (origin && origin === tab) return`), bo akcja i tak robi `refresh()`. Bez tego każda zmiana dawałaby dwa pełne odświeżenia. Inne karty tego samego profilu odświeżają się normalnie. Gdy `origin` jest dłuższy niż 64 znaki albo zawiera `|`, powiadomienie idzie bez niego i własna karta też się odświeży.

**Postgres LISTEN/NOTIFY.** `PostgresShoppingListEvents` (`packages/core/src/infrastructure/postgres-shopping-list-events.ts`): wysyłka to `SELECT pg_notify('sano_shopping_list', '<profileId>|<origin>')` przez Prisma, a słuchanie to **jedno** osobne połączenie `pg` na proces, otwierane leniwie przy pierwszym subskrybencie (`composition/shopping-list-events.ts`). Subskrybenci są w pamięci procesu, w mapie po profilu. Dzięki bazie jako szynie działa to między procesami (Docker i `pnpm dev` na tej samej bazie, kilka instancji web).

**Zerwane połączenie.** Błąd albo zamknięcie połączenia słuchacza (np. restart bazy) uruchamia ponowne łączenie z przerwami 2, 4, 8, 15, potem 30 s, dopóki ktoś słucha. Po udanym połączeniu `notifyAll` wysyła sygnał wszystkim subskrybentom (zdarzenia z przerwy mogły przepaść). Subskrybent, dla którego połączenie się nie udało, jest wypisywany, więc nie zostaje w pamięci.

**Strumień HTTP.** `events-stream.ts` odpowiada `text/event-stream` z `Cache-Control: no-store, no-transform` i `X-Accel-Buffering: no`, na starcie wysyła `retry: 3000`, a co 25 s komentarz `: ping`. Po stronie przeglądarki `LiveRefresh` łączy odświeżenia z 300 ms opóźnieniem. Service worker nie przechwytuje tego żądania (obsługuje tylko nawigacje i pliki statyczne, ADR 009). Każda otwarta strona listy trzyma jedno połączenie HTTP, a testy w przeglądarce nie mogą czekać na `networkidle`.

## Gdzie w kodzie

| Warstwa    | Pliki                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ekrany     | `apps/web/src/app/(app)/page.tsx`, `apps/web/src/app/(app)/posilek/[n]/page.tsx`, `apps/web/src/app/(app)/profil/**`, `apps/web/src/features/day-plan/*` (`online-day-plan.tsx`, `day-plan-view.tsx`, `meal-card.tsx`, `meal-state-toggles.tsx`, `meal-state-buttons.tsx`), `apps/web/src/features/profile/*`, `apps/web/src/features/recipe-choice/*`, `apps/web/src/app/(app)/zakupy/page.tsx`, `apps/web/src/features/shopping-list/*` (`actions.ts`, `online-shopping-list.tsx`, `shopping-list-view.tsx`, `shopping-items.tsx`, `shopping-forms.tsx`, `live-refresh.tsx`, `tab-origin.tsx`, `events-stream.ts`), `apps/web/src/app/(app)/zakupy/zdarzenia/route.ts`, zakładka w `features/navigation/tab-bar.tsx`, link „Lista zakupów” w `features/day-plan/day-plan-view.tsx`                                                                                 |
| Use case'y | `packages/core/src/application/meal-planning/profiles.ts`, `day-plan.ts`, `clock.ts`, `shopping-list.ts` (`GetShoppingLists`, `CreateShoppingList`, `ChangeShoppingDays`, `SetShoppingServings`, `ResetShoppingServings`, `SetShoppingChecked`, `ClearShoppingChecked`, `ShareShoppingList`, `DeleteShoppingList`, `WatchShoppingLists`), `packages/core/src/application/shopping-list-events.ts` (port powiadomień); tryb offline: `offline.ts` (`GetOfflineSnapshot`, `SyncOfflineChanges`, `createOffline` w `meal-planning-module.ts`: `offline` 2 operacje), widok z migawki `offline-view.ts` (`offlineDay`, `offlineWeek`, `todayOnDevice`, `withOfflineChanges`), format `offline-dto.ts`, klient `features/offline/*` ([offline](../przekrojowe/offline.md#gdzie-w-kodzie)); moduł `meal-planning-module.ts`: `profiles` 4 operacje, `day` 5, `shopping` 10 |
| Domena     | `packages/domain/src/meal-planning/profile.ts`, `meal-time.ts`, `day-plan.ts`, `day-summary.ts` (`summarizeDay`, `totalsByState`), `kcal-goal.ts`, `calendar.ts`, `shopping-list.ts` (agregat `ShoppingList`, opcje dni, uprawnienia), `shopping-list-contents.ts` (`buildShoppingList`), `shopping-list-repository.ts` (port)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Baza       | `Profile`, `ProfileMeal`, `DayPlan`, `MealSlot`, `ShoppingList`, `ShoppingListRecipe`, `ShoppingListCheck`, `ShoppingListShare`; `prisma-profile-repository.ts`, `prisma-day-plan-repository.ts`, `prisma-shopping-list-repository.ts`; powiadomienia: `packages/core/src/infrastructure/postgres-shopping-list-events.ts`, `packages/core/src/composition/shopping-list-events.ts`; format: `formatDayShort`, `formatShoppingDays` w `packages/core/src/presentation/format.ts`                                                                                                                                                                                                                                                                                                                                                                                     |

## Na rozmowie

- Planowanie tygodnia zamiast „zawsze dziś” to korekta zakresu w trakcie domykania zadania: referencja miała pasek tygodnia, a ludzie planują z wyprzedzeniem ([decyzja 2](../decyzje.md), historia STAR 2 w [rozmowie](../rozmowa.md)).
- Posiłek to zawsze 1 porcja: plan opisuje, co ja zjem. Porcje do gotowania są tylko na ekranie przepisu ([decyzja 9](../decyzje.md)).
- Przyciski stanu wysyłają stan docelowy, nie „przełącz”, więc dwuklik i ponowienie dają ten sam wynik. Stan z ekranu (`from`) odróżnia ponowienie od zmiany z nieaktualnej karty.
- Reguła „przepis tylko z grupy posiłku” jest w domenie, a nie tylko w UI, bo Server Action to publiczny `POST`.
- Lista zakupów: pozycje liczę z planu przy każdym odczycie, zapisuję tylko decyzje użytkownika (dni, porcje, odhaczenia, udostępnienia). Dzięki temu zmiana planu od razu zmienia listę, a nic się nie rozjeżdża ([decyzja 17](../decyzje.md)).
- Udostępnianie wskazuje profil, nie link, bo kiedyś dojdzie logowanie i wtedy zmieni się tylko źródło tożsamości. Bez logowania to wygoda, nie zabezpieczenie: każdy w VPN może wybrać dowolny profil ([decyzja 19](../decyzje.md)).
- Odświeżanie na żywo zrobiłem przez SSE, nie WebSocket, bo kanał jest potrzebny tylko w jedną stronę, a Route Handlery Next WebSocketów nie obsługują ([decyzja 20](../decyzje.md)).
- Stan posiłku i odhaczenia można zmieniać także bez sieci. Reguły planu (np. „Zjedzony tylko dziś i wstecz”) sprawdza przy wysyłce serwer, a konflikt stanu posiłku kończy się komunikatem, nie nadpisaniem ([offline](../przekrojowe/offline.md), [decyzje 22–25](../decyzje.md)).
