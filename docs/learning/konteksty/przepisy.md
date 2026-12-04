# Przepisy: przepisy, grupy, zamienniki i przeliczanie porcji

Kontekst `recipes` w kodzie: `packages/domain/src/recipes`, `packages/core/src/application/recipes`. Admin zarządza przepisami i grupami (moduły `recipes`, `recipeGroups` fasady admina), web czyta opublikowane przepisy i grupy (`recipes`, `recipeGroups` fasady web).

## Po co

Przepis łączy produkty z katalogu w danie: składniki z gramaturą i miarą domową, zamienniki, kroki, wskazówki, bazową liczbę porcji i grupy. Najważniejsze, co aplikacja z nim robi, to przeliczenie na dowolną liczbę porcji: ile gramów czego odważyć i ile kalorii ma porcja. Grupy to etykiety, z których użytkownik wybiera przepisy do posiłków w swoim szablonie.

## Reguły

| Reguła                                                                                                                                                                                                               | Dlaczego biznes tego chce                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Gramy są źródłem prawdy. Miara domowa tylko do wyświetlania, gramy w nawiasie zawsze (`docs/architecture.md#przeliczanie-porcji`)                                                                                    | Kalorie da się policzyć tylko z gramów. „Łyżka” to przybliżenie dla wygody w kuchni                                        |
| Przeliczenie: gramy × porcje / porcje bazowe. Zaokrąglamy tylko przy wyświetlaniu (`docs/architecture.md`)                                                                                                           | Brak kumulacji błędów zaokrągleń przy sumowaniu dnia                                                                       |
| Zamienniki tylko do podglądu, przeliczane jak składniki, nie wchodzą do makro (lessons 2026-11-26, [decyzja 5](../decyzje.md))                                                                                       | Plan ma jedną, jednoznaczną wartość kcal. Zamiennik to podpowiedź, a jego gramatura jest dobrana tak, by kcal były podobne |
| Ostrzeżenie, gdy kcal zamiennika odbiegają od składnika o więcej niż próg (domyślnie 10%), różnice poniżej 10 kcal pomijane (`packages/domain/src/recipes/substitute-kcal.ts`)                                       | Zamiennik ma być naprawdę wymienny kalorycznie. Procent przy małych ilościach nic nie mówi                                 |
| Zamiennik inny niż jego składnik i najwyżej raz przy nim; produkt najwyżej raz jako składnik (`recipe.ts`)                                                                                                           | Brak sprzecznych i zdublowanych wpisów                                                                                     |
| Przepis ma co najmniej jedną grupę, może mieć kilka; grupy bez kolejności, sortowane po nazwie (lessons 2026-11-30, [decyzja 3](../decyzje.md))                                                                      | Grupy to etykiety (posiłek, przedział kalorii), przepis pasuje do kilku                                                    |
| Grupy nie da się usunąć, gdy jest jedyną grupą jakiegoś przepisu albo używa jej szablon profilu. W zapisanym dniu planu grupa jest tylko odpinana (ADR 005)                                                          | Szablon musi mieć działającą grupę, a historia nie blokuje porządków w słowniku                                            |
| Publikacja wymaga składnika, kroku i samych opublikowanych produktów („Dodaj co najmniej jeden składnik”, „Wymień archiwalny produkt…”, `recipe.ts`)                                                                 | Użytkownik nie dostanie niepełnego przepisu ani przepisu na wycofanym produkcie                                            |
| Opublikowany przepis można edytować, ale musi zostać kompletny (`docs/architecture.md`, [decyzja 7](../decyzje.md))                                                                                                  | Poprawki w treści są częste, a przepis nie jest budulcem innych danych jak produkt                                         |
| Szkic niewidoczny w aplikacji, archiwalny poza listami, ale otwiera się pod adresem (`docs/architecture.md`)                                                                                                         | Stare plany dni nadal linkują do przepisu                                                                                  |
| Porcje 1–20, czasy 0–1440 min, czas łączny ≥ czas przygotowania (`recipe.ts`, `packages/domain/src/shared/servings.ts`)                                                                                              | Sensowne granice dla kuchni domowej                                                                                        |
| Nazwa przepisu nie musi być unikalna ([drobne ustalenia](../decyzje.md#drobne-ustalenia))                                                                                                                            | Dwa warianty przepisu mogą się nazywać tak samo                                                                            |
| Zapis ze starej karty przeglądarki odrzucony: „zmienił się w międzyczasie” (`docs/architecture.md`)                                                                                                                  | Dwie osoby edytujące naraz nie nadpiszą sobie zmian po cichu                                                               |
| Liczba porcji na ekranie przepisu w web niczego nie zapisuje: to kalkulator „ile przygotować”. „Zalecana liczba porcji: N” widać, gdy przepis jest rozpisany na więcej niż 1 porcję (decyzja użytkownika 2026-12-03) | Plan liczy 1 porcję na posiłek ([decyzja 9](../decyzje.md)), a gotowanie na kilka osób to osobna sprawa                    |

## Przypadki użycia

Wspólny wzorzec błędów (`toFormError`) jest w [przeglądzie](../przeglad.md#błędy-i-walidacja).

### UC-W9. Podgląd przepisu z zamiennikami (z porcjami)

- Aktor: domownik. Cel: zobaczyć, ile czego odważyć i czym można to zastąpić.
- Scenariusz główny:
  1. Link z karty posiłku: `/przepisy/<id>?porcje=1` (zawsze 1, bo posiłek to 1 porcja).
  2. `loadRecipe` parsuje `?porcje` (tylko liczba całkowita 1–20; inaczej porcje bazowe) i woła `recipes.details`.
  3. `GetRecipeDetails` odrzuca szkic (`isViewableInApp`), ładuje produkty i wywołuje `scaleRecipe` dla wybranej liczby porcji.
  4. Ekran pokazuje makro na 1 porcję, składniki i zamienniki przeliczone na N porcji oraz makro każdego wiersza na 100 g.
  5. „−” / „+” to zwykłe linki do `?porcje=N±1` (`replace`, `scroll={false}`). Przeliczenie zawsze robi serwer.
  6. Gdy przepis ma `baseServings` > 1, pod pytaniem „Ile porcji chcesz zrobić?” stoi stale „Zalecana liczba porcji: N” (także po −/+, żeby było wiadomo, do czego wrócić). Przy `baseServings` = 1 nie ma żadnej podpowiedzi (`servings-stepper.tsx#ServingsStepper`).
- Alternatywy: szkic, nieistniejące id albo id niebędące UUID → not-found. Archiwalny przepis się otwiera.
- Wynik: brak zmiany stanu. Porcje na tym ekranie **nie** zapisują się w planie dnia i nie zmieniają jego makro.
- Gdzie: `apps/web/src/app/przepisy/[id]/page.tsx` → `features/recipes/load-recipe.ts`, `recipe-details.tsx`, `servings-stepper.tsx`, `ingredient-list.tsx` → `GetRecipeDetails` (`packages/core/src/application/recipes/get-recipe-details.ts`) → `scaleRecipe` (`packages/domain/src/recipes/portion-calculator.ts`).

### UC-A6. Słownik grup przepisów

- Aktor: admin. Cel: etykiety przepisów, z których korzysta szablon posiłków.
- Scenariusz: `/grupy` → `recipeGroups.list` → dodaj / zmień nazwę / usuń.
- Błędy:
  - „Podaj nazwę grupy”, „Grupa „X” już istnieje”.
  - Usunięcie: „Nie można usunąć grupy „X”: to jedyna grupa przepisu „A”; jest w szablonie posiłków profilu „Domowy”.” (do 3 nazw, reszta „i N innych”).
  - Wyścig z szablonem: „Grupa trafiła w międzyczasie do szablonu profilu. Odśwież stronę.”.
- Wynik usunięcia:
  - przypisania do przepisów są usuwane kaskadowo;
  - zapisane dni planu tracą grupę (`SetNull`);
  - sprawdzenie i usunięcie dzieją się w jednej transakcji z `SELECT … FOR UPDATE` (wiersze przepisów tej grupy w stałej kolejności, bez zakleszczeń).
- Gdzie: `apps/admin/src/features/recipe-groups/*` → `packages/core/src/application/recipes/recipe-groups.ts` → `PrismaRecipeGroupRepository.deleteIfUnused`.

### UC-A7. Przegląd przepisów

- Aktor: admin. Scenariusz: `/` z filtrami `szukaj`, `status` (`szkic` / `opublikowany` / `archiwalny`) i `grupa` → `recipes.list` (`ListRecipesForAdmin`): wszystkie statusy, makro na porcję, liczba składników, flaga `hasArchivedProduct`.
- Filtry (`features/recipes/recipe-filters.tsx`): status i grupa to dwa `Select` (`name="status"`, `name="grupa"`, opcja pusta „Wszystkie”, `defaultValue` z adresu), formularz GET i wysyłka tylko przyciskiem „Filtruj”, jak przy produktach. Szczegóły w [interfejsie](../przekrojowe/interfejs.md#filtry-list-w-adminie).
- Gdzie: `apps/admin/src/app/page.tsx` → `features/recipes/recipe-filters.tsx`, `features/recipes/recipe-list.tsx`, `recipe-table.tsx` → `packages/core/src/application/recipes/admin-recipes.ts`.

### UC-A8. Utworzenie przepisu (z podglądem na żywo)

- Aktor: admin. Cel: nowy przepis, zapisany najpierw jako szkic.
- Scenariusz główny:
  1. `/przepisy/nowy` → `recipes.form` daje grupy, produkty do wyboru (opublikowane), ich miary i próg kcal zamienników.
  2. Admin wypełnia pola:
     - Grupy wybiera w `MultiSelect` (fieldset „Grupy”, `name="groupId"`, `required`): jedno pole `groupId` na wybraną grupę, czytane przez `getAll`. Gdy słownik grup jest pusty, zamiast pola jest tekst „Nie ma jeszcze grup. Dodaj je w słowniku grup.” z linkiem do `/grupy` (błąd serwera pokazany wtedy osobno, `role="alert"`).
     - W edytorze składników (`ingredients-editor.tsx`, `AmountFields`) produkt to `Combobox` (placeholder „Wpisz nazwę produktu…”): wpisany fragment nazwy zawęża listę bez wielkości liter i polskich znaków („mak” znajdzie „Mąka”). Opcje produktów mają `searchText` równy samej nazwie, żeby dopiski w etykiecie („(182 kcal/100 g)”, „, szkic”) nie pasowały do każdego wpisanego tekstu; lista opcji jest w `useMemo`.
     - Miara to `Select`, wyłączony, dopóki nie wybrano produktu z miarami. Zmiana produktu (także wyczyszczenie pola) zeruje miarę (`onValueChange` → `measureId: ""`).
     - Nowy składnik i nowy zamiennik dostają od razu fokus w polu produktu (`focusKey`).
     - Edytor składników na każdą zmianę woła `previewNutritionPerServing` (makro na porcję) i `previewSubstituteKcal` (ostrzeżenie przy zamienniku). Liczy domena, w przeglądarce (`@sano/core/preview`).
  3. Zapis: kroki i wskazówki to powtórzone pola, składniki to JSON w polu `ingredients`.
  4. `createRecipeAction` → `recipes.create`: zod (`recipeDetailsInput`), grupy istnieją, `Recipe.draft`, `checkRecipeProducts`, zapis w transakcji.
  5. `redirect("/przepisy/<id>?dodano=1")`.
- Błędy (przykłady):
  - Brak grupy: przy wysyłce bez wyboru formularz zatrzymuje się w przeglądarce (`use-required.ts`), pokazuje „Wybierz co najmniej jedną grupę” i ustawia fokus na pierwszym pustym polu; bez JS albo przed hydratacją wysyłka idzie dalej i zatrzymuje ją serwer tym samym komunikatem (`recipe-input.ts`). Serwer pozostaje źródłem prawdy.
  - „Podaj nazwę przepisu”, „Porcje: od 1 do 20”, „Czas łączny nie może być krótszy niż czas przygotowania”.
  - „Gramy: więcej niż 0”, „Ten produkt jest już wyżej na liście składników”, „Zamiennik musi być innym produktem niż składnik”, „Ten zamiennik jest już wyżej”.
  - „Wpisz treść kroku albo usuń wiersz”.
  - Produkt-szkic albo archiwalny w nowym wierszu: „Produkt „X” jest szkicem: nie można go dodać do przepisu” (ścieżka `ingredients.2.productId`). Miara innego produktu: „Ta miara nie należy do produktu „X””.
  - Brak pola `ingredients`: „Brak listy składników w formularzu. Odśwież stronę i spróbuj ponownie.”.
  - Usunięta w międzyczasie grupa, produkt albo miara: „Grupa, produkt albo miara zniknęły w międzyczasie. Odśwież stronę.”.
- Wynik: przepis `DRAFT`, może być niepełny (bez składników i kroków).
- Gdzie: `apps/admin/src/app/przepisy/nowy/page.tsx` → `features/recipes/recipe-form.tsx` (`RecipeFields`, `MultiSelect`), `ingredients-editor.tsx` (`Combobox`, `Select`) → `actions.ts#createRecipeAction` → `CreateRecipe` (`packages/core/src/application/recipes/save-recipe.ts`) → `Recipe.draft`, `checkRecipeProducts` (`packages/domain/src/recipes/recipe.ts`, `recipe-products.ts`) → `PrismaRecipeRepository.save`.

### UC-A9. Edycja przepisu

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
- Wynik: przepis zapisany w całości. Zdjęcie (`imageUrl`) zostaje bez zmian. Zmiana opublikowanego przepisu zmienia kcal także w zapisanych dniach planu ([decyzja 7](../decyzje.md)).
- Gdzie: `apps/admin/src/app/przepisy/[id]/page.tsx` → `features/recipes/recipe-page.tsx` → `actions.ts#updateRecipeAction` → `UpdateRecipe`.

### UC-A10. Publikacja, archiwizacja i usunięcie przepisu

- Aktor: admin. Scenariusz: `changeRecipeStatusAction` z `op`. Przyciski stoją za potwierdzeniem w `<details>` („Opublikuj…”, „Archiwizuj…”, „Usuń szkic…”).
  - `PublishRecipe`: `recipePublicationIssues` (co najmniej jeden składnik, co najmniej jeden krok, wszystkie produkty opublikowane), potem `recipe.publish()` (pełne reguły `Recipe.create`), potem `changeStatus(DRAFT → PUBLISHED)`.
  - `ArchiveRecipe`: `recipe.archive()`, potem `changeStatus`.
  - `DeleteRecipe`: tylko szkic, potem `delete(id, DRAFT)`.
- Błędy:
  - „Nie można opublikować przepisu „X”: dodaj co najmniej jeden krok; wymień archiwalny produkt „Y””.
  - „Zarchiwizować można tylko opublikowany przepis („X”)”.
  - „Nie można usunąć przepisu „X”: usunąć można tylko szkic, opublikowany zarchiwizuj”.
  - Status zmieniony w innej karcie: „Przepis zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.”.
- Wynik: „Opublikowano przepis.” / „Zarchiwizowano przepis.” albo `redirect("/?usunieto=1")`. Publikacja publikuje **zapisaną** wersję treści i nie sprawdza wersji formularza: wystarcza ostrzeżenie w tekście potwierdzenia ([drobne ustalenia](../decyzje.md#drobne-ustalenia)).
- Gdzie: `apps/admin/src/features/recipes/recipe-status-actions.tsx` → `actions.ts#changeRecipeStatusAction` → `packages/core/src/application/recipes/change-recipe-status.ts`.

## Cykl życia przepisu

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

## Przeliczanie porcji i makro

### Algorytm (`scaleRecipe`, `packages/domain/src/recipes/portion-calculator.ts`)

1. `ratio = porcje_docelowe / porcje_bazowe` (`Servings.ratioTo`).
2. Dla każdego składnika i każdego jego zamiennika liczymy `gramy = gramy_bazowe × ratio` (`Grams.multiply`).
3. Miara domowa: `ilość_miar = gramy / waga_miary_produktu` (bez zaokrągleń).
4. Makro wiersza: `wartość_na_100g × gramy / 100` (`Nutrition.forAmount`).
5. `totalNutrition` to suma makro **tylko składników**. Zamienniki są przeliczane, ale do sumy nie wchodzą.
6. `nutritionPerServing = totalNutrition / porcje_docelowe`.

Ten sam algorytm liczy makro posiłku w planie dnia, zawsze dla 1 porcji ([planowanie](planowanie.md#makro-posiłku-i-dnia)).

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
- przy bazowych 2 porcjach kasza ma 120 g, czyli 0,667 szklanki, a ekran pokaże „0,5 x szklanka (120 g)”. `formatMeasure` zaokrągla do 0,5 i nie schodzi poniżej 0,5. Gramy w nawiasie są zawsze dokładne. To świadomy kompromis.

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
  3. Reguła domeny może świadomie odwzorować zaokrąglenie ekranu: `KCAL_GOAL_TOLERANCE = 0,5` w planowaniu ([planowanie](planowanie.md#makro-posiłku-i-dnia)).

## Walidacje

| Obiekt / pole            | Reguła                                                             | Komunikat (przykład)                                                                                                      | Typ     | Miejsce w kodzie                                                            |
| ------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------- |
| RecipeGroup.name         | 1–50 znaków, unikalna                                              | „Grupa „X” już istnieje”                                                                                                  | blokada | `recipe-group.ts`, `recipe-groups.ts`                                       |
| RecipeGroup usunięcie    | żaden przepis bez grupy, żaden szablon profilu jej nie używa       | „Nie można usunąć grupy „X”: …”                                                                                           | blokada | `PrismaRecipeGroupRepository.deleteIfUnused`, `DeleteRecipeGroup`           |
| Recipe.name              | 1–100 znaków (bez unikalności)                                     | „Nazwa przepisu nie może być pusta”                                                                                       | blokada | `recipe.ts#validDetails`                                                    |
| Recipe.groupIds          | ≥ 1, bez powtórzeń, istnieją w bazie                               | „Przepis musi należeć do co najmniej jednej grupy”, „Wybrana grupa nie istnieje (mogła zostać usunięta). Odśwież stronę.” | blokada | `recipe.ts`, `save-recipe.ts#assertGroupsExist`                             |
| Recipe czasy             | całkowite 0–1440, łączny ≥ przygotowania                           | „Czas łączny nie może być krótszy niż czas przygotowania”                                                                 | blokada | `recipe.ts#assertMinutes`, `recipe-input.ts`                                |
| Recipe.baseServings      | całkowite 1–20                                                     | „Porcje: od 1 do 20”                                                                                                      | blokada | `recipe-input.ts`, `Servings.of`                                            |
| Recipe kroki / wskazówki | niepuste, ≤ 1000 znaków, ≤ 30 wierszy                              | „Krok 2 nie może być pusty”                                                                                               | blokada | `recipe.ts#nonEmptyLines`, `recipe-input.ts`                                |
| Składnik                 | gramy > 0 (≤ 10 000), produkt raz w przepisie, ≤ 50 składników     | „Składnik 3: ten sam produkt nie może wystąpić w przepisie dwa razy”                                                      | blokada | `recipe.ts#validIngredients`, `recipe-input.ts`                             |
| Zamiennik                | gramy > 0, inny niż składnik, raz przy składniku, ≤ 10             | „Składnik 1, zamiennik 1: składnik nie może być zamiennikiem samego siebie”                                               | blokada | `recipe.ts#validIngredients`                                                |
| Produkt w przepisie      | nowy wiersz tylko z opublikowanym produktem; miara z tego produktu | „Produkt „X” jest zarchiwizowany: nie można go dodać do przepisu”                                                         | blokada | `recipe-products.ts#checkRecipeProducts`                                    |
| Publikacja przepisu      | ≥ 1 składnik, ≥ 1 krok, wszystkie produkty opublikowane            | „Nie można opublikować przepisu „X”: …”                                                                                   | blokada | `recipe.ts#publicationIssues`, `recipe-products.ts#recipePublicationIssues` |

### Ostrzeżenie kcal zamiennika (nie blokuje zapisu)

- Funkcja: `checkSubstituteKcal` (`packages/domain/src/recipes/substitute-kcal.ts`).
- Wzór: kcal zamiennika dla jego gramów vs kcal składnika dla jego gramów. Podobne, gdy `|różnica| < 10` kcal (`MIN_SUBSTITUTE_KCAL_DIFFERENCE`) **lub** `odchylenie ≤ próg`.
- Próg: ustawienie `substituteKcalTolerancePercent`, domyślnie 10% ([ustawienia](ustawienia.md)).
- Gdzie widać: formularz przepisu, na żywo: „Inna kaloryczność niż składnik: zamiennik X kcal, składnik Y kcal (różnica Z%, próg P%).”. Dostępność jak przy ostrzeżeniu produktu (`SubstituteKcalWarning`, stały region `role="status"`).

Przykład z seeda: Jajecznica, zamiennik pieczywa. Chleb pełnoziarnisty 70 g ma 172,9 kcal, a chleb bezglutenowy 60 g ma 156 kcal. Różnica wynosi −16,9 kcal, odchylenie 9,8%. Przy progu 10% brak ostrzeżenia. Przy progu 9% ostrzeżenie pokaże „różnica 10 %”, bo `formatPercent` zaokrągla do całości.

## Zapis przepisu w bazie

`PrismaRecipeRepository.save`:

1. Jedna `$transaction`.
2. Nowy przepis: `create`. Zmiana: `updateMany where { id, status: expected.status, updatedAt: expected.version }`. Jeśli `count === 0`, rzucany jest `ConflictError` („Przepis zmienił się w międzyczasie…”). To optymistyczna kontrola współbieżności na znaczniku `updatedAt`.
3. `deleteMany` + `createMany` grup.
4. `deleteMany` składników (zamienniki usuwa kaskada) i ponowne `create` składników z zagnieżdżonymi zamiennikami. „Usuń i wstaw” omija `@@unique([recipeId, productId])` przy zamianie produktów między wierszami. Jest bezpieczne, bo nic spoza przepisu nie wskazuje na id składników (plan dnia wskazuje przepis). Miary produktu zapisuje się odwrotnie, po id (`upsert`), bo wskazują na nie przepisy.
5. Błąd FK (`P2003`, np. produkt usunięty w międzyczasie) jest zamieniany na `ConflictError`.

Zmiana statusu (`changeStatus`) to `updateMany where { id, status: from }`. Zmienia też `updatedAt`, więc formularz otwarty przed publikacją dostanie konflikt przy zapisie.

## Gdzie w kodzie

| Warstwa      | Pliki                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ekrany web   | `apps/web/src/app/przepisy/[id]/page.tsx`, `apps/web/src/features/recipes/*`                                                                                                                   |
| Ekrany admin | `apps/admin/src/app/page.tsx`, `apps/admin/src/app/przepisy/**`, `apps/admin/src/app/grupy/page.tsx`, `apps/admin/src/features/recipes/*`, `apps/admin/src/features/recipe-groups/*`           |
| Use case'y   | `packages/core/src/application/recipes/*`: moduły `published-recipes-module.ts`, `recipe-groups-reading-module.ts` (web), `recipe-administration-module.ts`, `recipe-groups-module.ts` (admin) |
| Domena       | `packages/domain/src/recipes/recipe.ts`, `recipe-products.ts`, `portion-calculator.ts`, `substitute-kcal.ts`, `recipe-group.ts`; `packages/domain/src/shared/servings.ts`                      |
| Baza         | `Recipe`, `RecipeGroupMember`, `RecipeIngredient`, `IngredientSubstitute`, `RecipeGroup`; `prisma-recipe-repository.ts`, `prisma-recipe-group-repository.ts`                                   |
| Przeglądarka | `previewNutritionPerServing`, `previewSubstituteKcal` w `packages/core/src/preview.ts`; formatowanie `packages/core/src/presentation/format.ts`                                                |

## Na rozmowie

- Przeliczanie porcji to jedna czysta funkcja domeny (`scaleRecipe`): mnożnik, gramy, makro z wartości na 100 g, suma tylko ze składników. Gramy są źródłem prawdy, miara domowa i zaokrąglenia to tylko prezentacja.
- Grupy to etykiety, nie kategorie: pierwszą wersję (jedna grupa, ręczna kolejność) cofnąłem po rozmowie z właścicielem produktu ([decyzja 3](../decyzje.md), historia STAR 1 w [rozmowie](../rozmowa.md)).
- Ekran przepisu pokazuje stale „Zalecaną liczbę porcji”, a nie samą liczbę bazową tylko po zmianie licznika (jak w pierwszej wersji, „Przepis bazowo”): przy daniu na kilka osób warto widzieć, ile porcji autor przepisu miał na myśli i do czego wrócić.
- Największy zysk dla admina z list wyboru to wyszukiwanie produktu w składniku po fragmencie nazwy, bo to najczęstsza czynność przy tworzeniu przepisów.
