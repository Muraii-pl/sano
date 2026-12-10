# Przepisy: przepisy, grupy, zamienniki i przeliczanie porcji

Kontekst `recipes` w kodzie: `packages/domain/src/recipes`, `packages/core/src/application/recipes`. Admin zarządza przepisami i grupami (moduły `recipes`, `recipeGroups` fasady admina), web czyta opublikowane przepisy i grupy (`recipes`, `recipeGroups` fasady web).

## Po co

Przepis łączy produkty z katalogu w danie: składniki z gramaturą i miarą domową, zamienniki, kroki, wskazówki, bazową liczbę porcji i grupy. Danie może mieć też sekcje, czyli dodatkowe części, np. sos, dip albo marynatę, każdą z własnymi składnikami i krokami. Dzięki temu sos czosnkowy do kurczaka nie musi być osobnym przepisem, a jego kalorie i gramy nie giną z planu. Najważniejsze, co aplikacja z nim robi, to przeliczenie na dowolną liczbę porcji: ile gramów czego odważyć i ile kalorii ma porcja. Grupy to etykiety, z których użytkownik wybiera przepisy do posiłków w swoim szablonie. Przepis może mieć też zdjęcie potrawy: pomaga rozpoznać danie na liście wyboru i w planie dnia, a admin dodaje je osobno, po zapisaniu przepisu.

## Reguły

| Reguła                                                                                                                                                                                                                                                                                          | Dlaczego biznes tego chce                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gramy są źródłem prawdy. Miara domowa tylko do wyświetlania, gramy w nawiasie zawsze (`docs/architecture.md#przeliczanie-porcji`)                                                                                                                                                               | Kalorie da się policzyć tylko z gramów. „Łyżka” to przybliżenie dla wygody w kuchni                                                                                           |
| Przeliczenie: gramy × porcje / porcje bazowe. Zaokrąglamy tylko przy wyświetlaniu (`docs/architecture.md`)                                                                                                                                                                                      | Brak kumulacji błędów zaokrągleń przy sumowaniu dnia                                                                                                                          |
| Zamienniki tylko do podglądu, przeliczane jak składniki, nie wchodzą do makro (lessons 2026-11-26, [decyzja 5](../decyzje.md))                                                                                                                                                                  | Plan ma jedną, jednoznaczną wartość kcal. Zamiennik to podpowiedź, a jego gramatura jest dobrana tak, by kcal były podobne                                                    |
| Ostrzeżenie, gdy kcal zamiennika odbiegają od składnika o więcej niż próg (domyślnie 10%), różnice poniżej 10 kcal pomijane (`packages/domain/src/recipes/substitute-kcal.ts`)                                                                                                                  | Zamiennik ma być naprawdę wymienny kalorycznie. Procent przy małych ilościach nic nie mówi                                                                                    |
| Zamiennik inny niż jego składnik i najwyżej raz przy nim; produkt najwyżej raz jako składnik w danej części przepisu (`recipe.ts`)                                                                                                                                                              | Brak sprzecznych i zdublowanych wpisów. Oliwa może być i w części głównej, i w sosie, bo to dwie osobne ilości do odważenia                                                   |
| Przepis może mieć sekcje (sos, dip, marynata) z własnymi składnikami, zamiennikami i krokami. Nazwę admin wpisuje dowolnie, bez słownika, limitu długości i liczby sekcji; nazwa musi być niepusta i unikalna w przepisie (decyzja użytkownika 2026-12-10, `docs/architecture.md`, `recipe.ts`) | Dodatki do dania są częścią tego, co się je, ale każdy przepis ma inne. Admin jest zaufany (decyzja 2026-12-10: „zachowujemy zaufanie”), więc limity byłyby tylko przeszkodą  |
| Sekcje mają wspólne porcje z częścią główną: jeden licznik na ekranie przepisu przelicza gramy wszystkich części tą samą proporcją. Wskazówki i czasy są wspólne dla całego przepisu (`portion-calculator.ts`)                                                                                  | Gotuje się jedno danie, więc nie ma sensu liczyć sosu osobno. Dwa liczniki łatwo rozjechać                                                                                    |
| Makro sekcji wchodzi do makro przepisu i do kcal posiłku w planie dnia (decyzja użytkownika 2026-12-10)                                                                                                                                                                                         | Sos też się je. Bez tego plan zaniżałby kalorie dania z dużą ilością oliwy czy majonezu                                                                                       |
| Publikacja wymaga w każdej sekcji co najmniej jednego składnika; kroki sekcji są opcjonalne (`recipe.ts`)                                                                                                                                                                                       | Sekcja bez składnika nic nie waży. Sos często ma jedno zdanie „wymieszaj”, które bywa zbędne                                                                                  |
| Archiwalny produkt zostaje tylko w swojej roli w tej samej części; w nowej albo przemianowanej sekcji musi być opublikowany (`recipe-products.ts`, review 2026-12-10)                                                                                                                           | Edycja przepisu nie wymusza wymiany starego składnika, ale archiwalny produkt nie trafia w nowe miejsca. Sekcje łączy się z zapisaną wersją po nazwie                         |
| Przepis ma co najmniej jedną grupę, może mieć kilka; grupy bez kolejności, sortowane po nazwie (lessons 2026-11-30, [decyzja 3](../decyzje.md))                                                                                                                                                 | Grupy to etykiety (posiłek, przedział kalorii), przepis pasuje do kilku                                                                                                       |
| Grupy nie da się usunąć, gdy jest jedyną grupą jakiegoś przepisu albo używa jej szablon profilu. W zapisanym dniu planu grupa jest tylko odpinana (ADR 005)                                                                                                                                     | Szablon musi mieć działającą grupę, a historia nie blokuje porządków w słowniku                                                                                               |
| Publikacja wymaga składnika, kroku (w części głównej) i samych opublikowanych produktów („Dodaj co najmniej jeden składnik”, „Wymień archiwalny produkt…”, `recipe.ts`)                                                                                                                         | Użytkownik nie dostanie niepełnego przepisu ani przepisu na wycofanym produkcie                                                                                               |
| Opublikowany przepis można edytować, ale musi zostać kompletny (`docs/architecture.md`, [decyzja 7](../decyzje.md))                                                                                                                                                                             | Poprawki w treści są częste, a przepis nie jest budulcem innych danych jak produkt                                                                                            |
| Szkic niewidoczny w aplikacji, archiwalny poza listami, ale otwiera się pod adresem (`docs/architecture.md`)                                                                                                                                                                                    | Stare plany dni nadal linkują do przepisu                                                                                                                                     |
| Porcje 1–20, czasy 0–1440 min, czas łączny ≥ czas przygotowania (`recipe.ts`, `packages/domain/src/shared/servings.ts`)                                                                                                                                                                         | Sensowne granice dla kuchni domowej                                                                                                                                           |
| Nazwa przepisu nie musi być unikalna ([drobne ustalenia](../decyzje.md#drobne-ustalenia))                                                                                                                                                                                                       | Dwa warianty przepisu mogą się nazywać tak samo                                                                                                                               |
| Zapis ze starej karty przeglądarki odrzucony: „zmienił się w międzyczasie” (`docs/architecture.md`)                                                                                                                                                                                             | Dwie osoby edytujące naraz nie nadpiszą sobie zmian po cichu                                                                                                                  |
| Liczba porcji na ekranie przepisu w web niczego nie zapisuje: to kalkulator „ile przygotować”. „Zalecana liczba porcji: N” widać, gdy przepis jest rozpisany na więcej niż 1 porcję (decyzja użytkownika 2026-12-03)                                                                            | Plan liczy 1 porcję na posiłek ([decyzja 9](../decyzje.md)), a gotowanie na kilka osób to osobna sprawa                                                                       |
| Zdjęcie potrawy jest osobne od treści przepisu: dodaje się je, podmienia i usuwa w osobnym formularzu, od razu, bez zapisu całego przepisu. Zwykły zapis przepisu zdjęcia nie rusza (`recipe.ts`, `changeImage`, ADR 008, decyzja użytkownika 2026-12-04)                                       | Zdjęcie nie zmienia treści, więc nie powinno wymagać kompletnego przepisu ani kontroli wersji formularza. Opublikowany przepis może dostać zdjęcie nawet po zaostrzeniu reguł |
| Zdjęcie można zmienić w szkicu i w opublikowanym przepisie, w archiwalnym tylko oglądać; nowy przepis dostaje zdjęcie po zapisaniu szkicu (`recipe.ts`: „Nie można zmienić zdjęcia przepisu … jest zarchiwizowany”)                                                                             | Archiwalny przepis jest zamrożony do odczytu, a przepis bez zapisu nie ma jeszcze adresu, do którego można przypisać plik                                                     |
| Zdjęcie: JPEG, PNG albo WebP, do 10 MB i 50 Mpx; HEIC odpada (`domain/recipes/recipe-image.ts`)                                                                                                                                                                                                 | Zdjęcie z telefonu da się wgrać bez zmniejszania, a limity chronią serwer przed plikiem, który po rozpakowaniu zająłby gigabajty                                              |
| Z jednego zdjęcia powstaje kilka wersji (miniatura 192 px, 480, 960 i 1600 px, WebP) bez metadanych, w tym położenia GPS, a przeglądarka dostaje wersję dopasowaną do ekranu (ADR 008)                                                                                                          | Telefon nie ściąga kilku MB, a zdjęcie z domowej kuchni nie zdradza, gdzie zostało zrobione                                                                                   |
| Przepis bez zdjęcia pokazuje własną grafikę talerza, na ekranie przepisu z napisem „Brak zdjęcia” (decyzja użytkownika, `tasks/todo.md`)                                                                                                                                                        | Ekran i listy mają stały układ, a brak zdjęcia jest widoczny, a nie wygląda na błąd ładowania                                                                                 |
| Usunięcie szkicu usuwa też jego zdjęcie, a podmiana zdjęcia usuwa stare pliki (ADR 008)                                                                                                                                                                                                         | Magazyn nie rośnie od zdjęć, do których nic już nie prowadzi                                                                                                                  |

## Przypadki użycia

Wspólny wzorzec błędów (`toFormError`) jest w [przeglądzie](../przeglad.md#błędy-i-walidacja).

### UC-W9. Podgląd przepisu z zamiennikami (z porcjami)

- Aktor: domownik. Cel: zobaczyć, ile czego odważyć i czym można to zastąpić.
- Scenariusz główny:
  1. Link z karty posiłku: `/przepisy/<id>?porcje=1` (zawsze 1, bo posiłek to 1 porcja).
  2. `loadRecipe` parsuje `?porcje` (tylko liczba całkowita 1–20; inaczej porcje bazowe) i woła `recipes.details`.
  3. `GetRecipeDetails` odrzuca szkic (`isViewableInApp`), ładuje produkty (składniki i zamienniki ze wszystkich części) i wywołuje `scaleRecipe` dla wybranej liczby porcji. DTO ma część główną (`ingredients`, `steps`) i `sections` (`RecipeSectionDto`: id, nazwa, składniki, kroki).
  4. Ekran pokazuje na górze zdjęcie potrawy (`RecipePhoto size="full"`, kadr 4:3, `priority`: ładowane od razu, `sizes="(min-width: 28rem) 26rem, calc(100vw - 2rem)"`, `srcSet` z wersji 480, 960 i 1600 px; przepis bez zdjęcia ma grafikę talerza z napisem „Brak zdjęcia”), a pod nim makro na 1 porcję (ze wszystkich części, sos też się liczy), składniki i zamienniki przeliczone na N porcji oraz makro każdego wiersza na 100 g.
  5. Kolejność w sekcji „Składniki” (`recipe-details.tsx`): licznik porcji, zdanie „Wartości odżywcze składników na 100 g.” (raz, nad całą sekcją), lista części głównej, potem każda sekcja przepisu jako `<section>` z podtytułem `h3` (nazwa) i własną `IngredientList`. Licznik jest jeden: sekcje przelicza ta sama proporcja.
  6. Kolejność w sekcji „Jak to zrobić?” (`recipe-steps.tsx`): kroki części głównej (`MarginList`), potem kroki tylko tych sekcji, które je mają, każda z podtytułem `h3` i własną numeracją od 1. Wskazówki (`tips`) są wspólne i stoją na końcu. Gdy nie ma kroków głównych ani sekcyjnych, sekcji „Jak to zrobić?” nie ma.
  7. „−” / „+” to zwykłe linki do `?porcje=N±1` (`replace`, `scroll={false}`). Przeliczenie zawsze robi serwer.
  8. Gdy przepis ma `baseServings` > 1, pod pytaniem „Ile porcji chcesz zrobić?” stoi stale „Zalecana liczba porcji: N” (także po −/+, żeby było wiadomo, do czego wrócić). Przy `baseServings` = 1 nie ma żadnej podpowiedzi (`servings-stepper.tsx#ServingsStepper`).
- Alternatywy: szkic, nieistniejące id albo id niebędące UUID → not-found. Archiwalny przepis się otwiera.
- Wynik: brak zmiany stanu. Porcje na tym ekranie **nie** zapisują się w planie dnia i nie zmieniają jego makro.
- Gdzie: `apps/web/src/app/przepisy/[id]/page.tsx` → `features/recipes/load-recipe.ts`, `recipe-details.tsx`, `servings-stepper.tsx`, `ingredient-list.tsx` → `GetRecipeDetails` (`packages/core/src/application/recipes/get-recipe-details.ts`) → `scaleRecipe` (`packages/domain/src/recipes/portion-calculator.ts`, `ScaledSection`), `recipe-steps.tsx`. Zdjęcie: `recipe-details.tsx` → `RecipePhoto` (`packages/ui/src/recipe-photo.tsx`), adres z `recipeImageSources` ([interfejs](../przekrojowe/interfejs.md#zdjęcie-potrawy-recipephoto)).

### UC-W11. Plik zdjęcia potrawy (Route Handler `/zdjecia/[plik]`)

- Aktor: przeglądarka domownika (web) albo admina (admin), pośrednio przez `<img>`. Cel: dostać plik zdjęcia z magazynu S3 bez łączenia przeglądarki z Garage.
- Scenariusz główny:
  1. `<img src/srcSet>` prosi o `/zdjecia/<id przepisu>-<id wgrania>[_192x192|_480w|_960w].webp`.
  2. `GET` (`apps/web/src/app/zdjecia/[plik]/route.ts`, w adminie identyczny plik z `getAdminCore()`) woła `recipes.image.read.execute({ fileName })`.
  3. `ReadRecipeImage` (zod: nazwa 1–200 znaków) przekazuje nazwę do `RecipeImageReader.read`. `S3RecipeImageReader` najpierw sprawdza nazwę jednym wyrażeniem regularnym (`parseRecipeImageFileName`: UUID przepisu, 16 znaków szesnastkowych wgrania, opcjonalny dopisek, `.webp`, małe litery) i dopiero wtedy pyta bucket (`GetObject`).
  4. Odpowiedź 200: bajty pliku, `Content-Type` z magazynu (domyślnie `image/webp`), `Cache-Control: public, max-age=31536000, immutable` (każde wgranie ma nową nazwę, więc plik się nie zmienia), `X-Content-Type-Options: nosniff`.
- Alternatywy: nazwa spoza schematu (np. `../x`, inne rozszerzenie), brak pliku (`NoSuchKey`) albo nazwa za długa lub pusta (`ZodError`) → 404 z tekstem „Nie ma takiego zdjęcia” i `Cache-Control: no-store`. Inny błąd (np. Garage nie działa) → 500 (nie jest ukrywany).
- Nie sprawdza statusu przepisu: nazwa zawiera losowy identyfikator wgrania, więc nie da się jej zgadnąć, a admin musi widzieć zdjęcia szkiców. Web ma klucz S3 tylko do odczytu, admin do odczytu i zapisu.
- Wynik: brak zmiany stanu.
- Gdzie: `<img>` → `apps/web/src/app/zdjecia/[plik]/route.ts` i `apps/admin/src/app/zdjecia/[plik]/route.ts` → `recipes.image.read` (`ReadRecipeImage`, `packages/core/src/application/recipes/read-recipe-image.ts`) → `S3RecipeImageReader` (`packages/core/src/infrastructure/storage/s3-recipe-image-reader.ts`).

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

- Aktor: admin. Scenariusz: `/` z filtrami `szukaj`, `status` (`szkic` / `opublikowany` / `archiwalny`) i `grupa` → `recipes.list` (`ListRecipesForAdmin`): wszystkie statusy, makro na porcję (z sekcjami), liczba składników (ze wszystkich części: `recipe.allIngredients().length`), flaga `hasArchivedProduct`, adres zdjęcia. W kolumnie nazwy tabela pokazuje miniaturę (`RecipePhoto size="thumb"`, ozdobną) obok linku z nazwą, także dla szkiców.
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
     - Składniki, sekcje i makro: `RecipeFields` trzyma w stanie wiersze części głównej (`ingredients`) i wszystkich sekcji (`sections`), a `IngredientsEditor` jest kontrolowany (`rows`, `onRowsChange`, `pathPrefix`). Każda zmiana woła w formularzu `previewNutritionPerServing` na wierszach ze wszystkich części (`NutritionSummary` nad edytorem składników), a w wierszu zamiennika `previewSubstituteKcal` (ostrzeżenie kcal). Liczy domena, w przeglądarce (`@sano/core/preview`). Makro na żywo obejmuje więc sos.
     - Sekcje (`sections-editor.tsx#SectionsEditor`, fieldset „Sekcje (np. sos, dip)”): „Dodaj sekcję” dodaje kartę „Sekcja N: <nazwa>” z polem „Nazwa sekcji” (fokus od razu), własnym edytorem składników (nagłówki `h4`, bo karta ma `h3`; tekst „Brak składników. Do publikacji sekcja potrzebuje co najmniej jednego.”) i własną listą kroków (`LineListEditor` z `onTextsChange`, „Dodaj krok sekcji”, podpowiedź „Opcjonalne. Numeracja w aplikacji zaczyna się od 1 w każdej sekcji.”). Przyciski ↑ / ↓ zmieniają kolejność, „Usuń sekcję” usuwa kartę. Bez limitu liczby sekcji. Po przesunięciu albo usunięciu sekcji błędy z poprzedniego zapisu znikają z kart (`staleAt`), bo numery w ścieżkach (`sections.1…`) wskazywałyby inną sekcję.
  3. Zapis: kroki i wskazówki części głównej to powtórzone pola. Składniki (`ingredients`) i sekcje (`sections`, wraz ze składnikami i krokami) to JSON w dwóch ukrytych polach, zawsze pełne listy (`actions.ts#parseJsonList`).
  4. `createRecipeAction` → `recipes.create`: zod (`recipeDetailsInput`, pole `sections` wymagane, pustą listę formularz wysyła jako `[]`), grupy istnieją, `Recipe.draft` (sekcje, składniki i zamienniki dostają nowe id), `checkRecipeProducts` (części: `ingredients` i `sections.N.ingredients`), zapis w transakcji.
  5. `redirect("/przepisy/<id>?dodano=1")`.
- Błędy (przykłady):
  - Brak grupy: przy wysyłce bez wyboru formularz zatrzymuje się w przeglądarce (`use-required.ts`), pokazuje „Wybierz co najmniej jedną grupę” i ustawia fokus na pierwszym pustym polu; bez JS albo przed hydratacją wysyłka idzie dalej i zatrzymuje ją serwer tym samym komunikatem (`recipe-input.ts`). Serwer pozostaje źródłem prawdy.
  - „Podaj nazwę przepisu”, „Porcje: od 1 do 20”, „Czas łączny nie może być krótszy niż czas przygotowania”.
  - „Gramy: więcej niż 0”, „Ten produkt jest już wyżej w tej części przepisu” (reguła per część: ten sam produkt w części głównej i w sosie jest dozwolony), „Zamiennik musi być innym produktem niż składnik”, „Ten zamiennik jest już wyżej”.
  - „Wpisz treść kroku albo usuń wiersz” (także dla kroków sekcji, ścieżka `sections.N.steps.M`).
  - Sekcje: „Podaj nazwę sekcji, np. Sos czosnkowy” (ścieżka `sections.N.name`), „Sekcja o tej nazwie jest już wyżej” (nazwy bez rozróżniania wielkości liter, „Sos” i „sos” to ta sama). Błędy składników sekcji mają ścieżki `sections.N.ingredients.M.productId` i pokazują się przy wierszu w karcie sekcji.
  - Produkt-szkic albo archiwalny w nowym wierszu: „Produkt „X” jest szkicem: nie można go dodać do przepisu” (ścieżka `ingredients.2.productId`). Miara innego produktu: „Ta miara nie należy do produktu „X””.
  - Brak pola `ingredients`: „Brak listy składników w formularzu. Odśwież stronę i spróbuj ponownie.”. Tak samo dla `sections`: „Brak listy sekcji w formularzu. …”; zepsuty JSON: „Nie udało się odczytać składników.” / „Nie udało się odczytać sekcji. Odśwież stronę i spróbuj ponownie.”. Brak listy to błąd, a nie pusta lista, bo zapis skasowałby składniki albo sekcje.
  - Usunięta w międzyczasie grupa, produkt albo miara: „Grupa, produkt albo miara zniknęły w międzyczasie. Odśwież stronę.”.
- Wynik: przepis `DRAFT`, może być niepełny (bez składników i kroków, sekcja może być bez składników). Bez zdjęcia: formularz nowego przepisu nie ma pola zdjęcia, tylko podpowiedź „Zdjęcie dodasz po zapisaniu szkicu.” (`recipe-page.tsx#NewRecipeForm`); zdjęcie dodaje się w [UC-A13](#uc-a13-dodanie-lub-podmiana-zdjęcia-potrawy).
- Gdzie: `apps/admin/src/app/przepisy/nowy/page.tsx` → `features/recipes/recipe-form.tsx` (`RecipeFields`, `MultiSelect`), `sections-editor.tsx` (`SectionsEditor`, `toSectionInput`), `ingredients-editor.tsx` (`Combobox`, `Select`), `line-list-editor.tsx` → `actions.ts#createRecipeAction` (`readRecipeForm`, `parseJsonList`) → `CreateRecipe` (`packages/core/src/application/recipes/save-recipe.ts`, `toDetails`) z wejściem `recipe-input.ts#recipeDetailsInput` → `Recipe.draft`, `checkRecipeProducts` (`packages/domain/src/recipes/recipe.ts`, `recipe-products.ts`) → `PrismaRecipeRepository.save`.

### UC-A9. Edycja przepisu

- Aktor: admin. Warunki wstępne: przepis jest szkicem albo opublikowany (archiwalny jest tylko do odczytu).
- Scenariusz główny: `recipes.form` (z `version`; formularz ten sam co w UC-A8, grupy w `MultiSelect` z zaznaczonymi dotychczasowymi, sekcje w kartach z zapisanymi nazwami, składnikami i krokami: `RecipeEditDto.sections`) → zapis → `recipes.update`:
  1. Porównanie wersji.
  2. Grupy.
  3. `recipe.update(...)`: opublikowany musi pozostać pełny.
  4. `checkRecipeProducts(updated, products, previous)`: archiwalny produkt może zostać w swojej dotychczasowej roli, ale tylko w tej samej części. Część główna jest stała, a sekcję łączy się z zapisaną wersją po nazwie (bez rozróżniania wielkości liter), bo sekcje dostają nowe id przy każdym zapisie. Archiwalny produkt z części głównej nie wejdzie więc do sosu, a w sekcji przemianowanej albo nowej wszystkie produkty muszą być opublikowane.
  5. `save(updated, { status, version })`.
- Błędy:
  - „Przepis zmienił się w międzyczasie (np. w innej karcie). Odśwież stronę: niezapisane zmiany trzeba będzie wprowadzić ponownie.”.
  - „Nie można edytować przepisu „X”: jest zarchiwizowany”.
  - Opublikowany bez składników: „Przepis „X” nie jest gotowy do publikacji: dodaj co najmniej jeden składnik”.
  - Zamiennik przeniesiony pod inny składnik: „Składnik się zmienił, a zamiennik „X” jest zarchiwizowany: wybierz inny zamiennik”.
- Wynik: przepis zapisany w całości (sekcje, składniki i zamienniki zastąpione nowymi wierszami). Edytor sekcji pokazuje tylko to, co formularz wysłał: usunięta karta oznacza usuniętą sekcję. Zdjęcie (`imageUrl`) zostaje bez zmian: `Recipe.update` kopiuje je z poprzedniej wersji, a `PrismaRecipeRepository.save` w ogóle go nie zapisuje (zdjęcie zmienia tylko `changeImage`, patrz [Zapis przepisu w bazie](#zapis-przepisu-w-bazie)). Pod formularzem jest osobny formularz zdjęcia ([UC-A13](#uc-a13-dodanie-lub-podmiana-zdjęcia-potrawy)). Zmiana opublikowanego przepisu zmienia kcal także w zapisanych dniach planu ([decyzja 7](../decyzje.md)).
- Widok tylko do odczytu (archiwalny, `recipe-page.tsx#RecipeReadOnly`): po liście składników i kroków części głównej każda sekcja ma własny nagłówek, listę składników z zamiennikami i kroki („Kroki: <nazwa>”, tylko gdy są).
- Gdzie: `apps/admin/src/app/przepisy/[id]/page.tsx` → `features/recipes/recipe-page.tsx` → `actions.ts#updateRecipeAction` → `UpdateRecipe` (`Recipe.update`, `checkRecipeProducts`).

### UC-A10. Publikacja, archiwizacja i usunięcie przepisu

- Aktor: admin. Scenariusz: `changeRecipeStatusAction` z `op`. Przyciski stoją za potwierdzeniem w `<details>` („Opublikuj…”, „Archiwizuj…”, „Usuń szkic…”).
  - `PublishRecipe`: `recipePublicationIssues` (co najmniej jeden składnik i jeden krok w części głównej, co najmniej jeden składnik w każdej sekcji, kroki sekcji opcjonalne, wszystkie produkty ze wszystkich części opublikowane), potem `recipe.publish()` (pełne reguły `Recipe.create`), potem `changeStatus(DRAFT → PUBLISHED)`.
  - `ArchiveRecipe`: `recipe.archive()`, potem `changeStatus`.
  - `DeleteRecipe`: tylko szkic, potem `delete(id, DRAFT)`, a po udanym usunięciu `removeRecipeImageQuietly` kasuje wszystkie pliki zdjęcia szkicu (jeśli je miał). Błąd usuwania plików jest tylko logowany (`console.error`) i nie cofa usunięcia przepisu: zostaje osierocony plik.
- Błędy:
  - „Nie można opublikować przepisu „X”: dodaj co najmniej jeden krok; wymień archiwalny produkt „Y””.
  - Pusta sekcja: „Nie można opublikować przepisu „X”: sekcja „Dip”: dodaj co najmniej jeden składnik” (nazwa sekcji zostaje w oryginalnej pisowni, małą literą zaczyna się tylko brak: `lowerFirst`).
  - „Zarchiwizować można tylko opublikowany przepis („X”)”.
  - „Nie można usunąć przepisu „X”: usunąć można tylko szkic, opublikowany zarchiwizuj”.
  - Status zmieniony w innej karcie: „Przepis zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.”.
- Wynik: „Opublikowano przepis.” / „Zarchiwizowano przepis.” albo `redirect("/?usunieto=1")`. Publikacja publikuje **zapisaną** wersję treści i nie sprawdza wersji formularza: wystarcza ostrzeżenie w tekście potwierdzenia ([drobne ustalenia](../decyzje.md#drobne-ustalenia)).
- Gdzie: `apps/admin/src/features/recipes/recipe-status-actions.tsx` → `actions.ts#changeRecipeStatusAction` → `packages/core/src/application/recipes/change-recipe-status.ts`.

### UC-A13. Dodanie lub podmiana zdjęcia potrawy

- Aktor: admin. Cel: pokazać domownikom, jak wygląda danie.
- Warunki wstępne: przepis zapisany (szkic albo opublikowany). Archiwalny nie ma formularza zdjęcia (strona jest tylko do odczytu, zdjęcie widać bez możliwości zmiany).
- Scenariusz główny:
  1. Na `/przepisy/<id>` pod formularzem treści stoi osobny formularz „Zdjęcie” (`recipe-image-form.tsx#RecipeImageForm`): podgląd obecnego zdjęcia w kadrze 4:3 (`recipeImageSources(imageUrl, "full")`) albo grafika „Brak zdjęcia”, pole pliku (`accept` z listy typów domeny) i podpowiedź „JPEG, PNG lub WebP, najwyżej 10 MB. Aplikacja przytnie zdjęcie do kadru 4:3.”.
  2. Po wyborze pliku przeglądarka sprawdza typ (`File.type`) i rozmiar (`checkFile`). Poprawny plik pokazuje się w podglądzie (`URL.createObjectURL`) z podpisem „Podgląd, jeszcze niezapisane: <nazwa pliku>”.
  3. „Zapisz zdjęcie” (przy podmianie „Zmień zdjęcie”) wysyła formularz z `op=save`. Przy wysyłce przycisk pokazuje „Wysyłanie…”, a pole pliku jest wyłączone. Brak pliku zatrzymuje `onSubmit` z „Wybierz plik ze zdjęciem”.
  4. `changeRecipeImageAction` (osobna akcja, `apps/admin/src/features/recipes/actions.ts`) czyta `File`, zamienia go na `Uint8Array` i woła `recipes.image.set` (`SetRecipeImage`).
  5. `SetRecipeImage.execute` w tej kolejności:
     - zod (`recipeId` UUID, `type`, `bytes`) i reguły wejścia: niepusty plik, typ z `RECIPE_IMAGE_INPUT_TYPES`, najwyżej 10 MB;
     - ładuje przepis i `recipe.assertImageChangeable()` (archiwalny odpada, zanim powstanie jakikolwiek plik);
     - `images.save(recipeId, bytes)`: `processRecipeImage` (`sharp`) sprawdza format po treści, obraca według EXIF i tworzy cztery wersje WebP bez metadanych; potem zapis czterech plików pod nowym, losowym identyfikatorem wgrania (`randomBytes`, 64 bity);
     - `recipes.changeImage(id, staryAdres, nowyAdres)` zmienia adres przy przepisie, ale tylko jeśli w bazie nadal jest stary adres (compare-and-set);
     - na końcu usuwa pliki starego zdjęcia (`removeRecipeImageQuietly`).
  6. Akcja woła `refresh()` i zwraca „Zapisano zdjęcie.”. Formularz dostaje nowy `key`, więc wybór pliku i podgląd się czyszczą, a strona pokazuje nowe zdjęcie.
- Błędy (przy polu pliku, `role="alert"`):
  - „Wybierz plik ze zdjęciem”: brak pliku albo plik pusty.
  - „Obsługiwane formaty: JPEG, PNG, WebP”: zły `File.type`. To samo sprawdza przeglądarka i use case (formularz ma `noValidate`, ostatecznie decyduje serwer).
  - „Zdjęcie może mieć najwyżej 10 MB”: za duży plik. Limit Server Actions to 11 MB (`apps/admin/next.config.ts`), więc plik większy niż to zatrzyma Next jeszcze przed akcją.
  - „Plik nie jest poprawnym zdjęciem JPEG, PNG ani WebP”: `sharp` nie rozpoznał formatu po treści (np. inny plik z rozszerzeniem `.jpg`) albo plik jest uszkodzony.
  - „Zdjęcie ma za dużą rozdzielczość (najwyżej 50 Mpx)”: limit pikseli wejścia (`limitInputPixels`).
  - Archiwalny przepis: „Nie można zmienić zdjęcia przepisu „X”: jest zarchiwizowany” (nad formularzem).
  - Przepis zmieniony w międzyczasie (zmiana adresu zdjęcia w innej karcie, archiwizacja, usunięcie): „Przepis zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.”. Use case wtedy usuwa nowo zapisane pliki (adres w bazie się nie zmienił).
  - Przepis nie istnieje: strona not-found.
- Wynik: `Recipe.imageUrl` = `/zdjecia/<id przepisu>-<id wgrania>.webp`, w magazynie cztery pliki (`.webp`, `_192x192.webp`, `_480w.webp`, `_960w.webp`), stare pliki usunięte. Wersja formularza treści (`updatedAt`) się nie zmienia, więc otwarty obok formularz przepisu nie dostanie przez to konfliktu.
- Kolejność jest celowa: plik → baza → usunięcie starych. Przy awarii w środku zostają najwyżej osierocone pliki, nigdy przepis wskazujący brakujący plik ([zapis w bazie](#zapis-przepisu-w-bazie), ADR 008).
- Gdzie: `apps/admin/src/features/recipes/recipe-image-form.tsx` (limity z `form-limits.ts#RECIPE_IMAGE_LIMITS`) → `actions.ts#changeRecipeImageAction` → `SetRecipeImage` (`packages/core/src/application/recipes/change-recipe-image.ts`) → `Recipe.assertImageChangeable`, `Recipe.changeImage` (`packages/domain/src/recipes/recipe.ts`), `isRecipeImageInputType` (`packages/domain/src/recipes/recipe-image.ts`) → `S3RecipeImageStore.save` (`packages/core/src/infrastructure/storage/s3-recipe-image-store.ts`) i `processRecipeImage` (`recipe-image-processing.ts`) → `PrismaRecipeRepository.changeImage`.

### UC-A14. Usunięcie zdjęcia potrawy

- Aktor: admin. Cel: wrócić do grafiki „Brak zdjęcia”. Warunek: przepis ma zdjęcie, jest szkicem albo opublikowany.
- Scenariusz główny:
  1. Pod polem pliku jest przycisk „Usuń zdjęcie…” (widoczny tylko, gdy przepis ma zdjęcie), który rozwija potwierdzenie: „Zdjęcie zniknie z przepisu w aplikacji. Zostanie grafika „Brak zdjęcia”.”.
  2. „Tak, usuń zdjęcie” wysyła `op=remove` do tej samej akcji (`changeRecipeImageAction`) → `recipes.image.remove` (`RemoveRecipeImage`).
  3. `RemoveRecipeImage`: ładuje przepis, `recipe.changeImage(undefined)` (reguła domeny: nie dla archiwalnego), jeśli zdjęcia i tak nie ma, kończy bez zmian. Potem `recipes.changeImage(id, staryAdres, undefined)` (adres → `NULL`, z compare-and-set) i dopiero potem kasuje pliki.
  4. Akcja zwraca „Usunięto zdjęcie.”.
- Błędy: archiwalny przepis „Nie można zmienić zdjęcia przepisu „X”: jest zarchiwizowany”; zdjęcie zmienione w międzyczasie w innej karcie: „Przepis zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.”; nieznana wartość `op`: „Nieznana operacja.”.
- Wynik: `Recipe.imageUrl` = `NULL`, pliki zdjęcia usunięte z magazynu. Błąd usuwania plików jest tylko logowany (osierocony plik, brak wpływu na użytkownika).
- Gdzie: `recipe-image-form.tsx` (`Confirm` z `status-controls`) → `actions.ts#changeRecipeImageAction` → `RemoveRecipeImage` (`change-recipe-image.ts`) → `Recipe.changeImage` → `PrismaRecipeRepository.changeImage`, `S3RecipeImageStore.remove`.

## Cykl życia przepisu

```mermaid
stateDiagram-v2
  state "Szkic (DRAFT)" as DRAFT
  state "Opublikowany (PUBLISHED)" as PUBLISHED
  state "Archiwalny (ARCHIVED)" as ARCHIVED
  [*] --> DRAFT: create (Recipe.draft)
  DRAFT --> DRAFT: update (może być niepełny), zdjęcie
  DRAFT --> PUBLISHED: publish (pełny, produkty opublikowane)
  PUBLISHED --> PUBLISHED: update (musi zostać pełny), zdjęcie
  PUBLISHED --> ARCHIVED: archive
  DRAFT --> [*]: delete
```

| Operacja / widoczność                      | Szkic           | Opublikowany               | Archiwalny                          |
| ------------------------------------------ | --------------- | -------------------------- | ----------------------------------- |
| Edycja (`isEditable`)                      | tak             | tak                        | nie                                 |
| Usunięcie                                  | tak             | nie                        | nie                                 |
| Zdjęcie: dodanie, podmiana, usunięcie      | tak             | tak                        | nie                                 |
| Usunięcie plików zdjęcia                   | z przepisem     | przy podmianie i usunięciu | nie dotyczy                         |
| Na listach w web (`isListedInApp`)         | nie             | tak                        | nie                                 |
| Ekran `/przepisy/<id>` (`isViewableInApp`) | nie (not-found) | tak                        | tak (stare plany dni)               |
| Wybór do posiłku (`DayPlan.chooseRecipe`)  | nie             | tak, tylko z grupy posiłku | nie, ale zostaje w zapisanym dniu   |
| Kto widzi                                  | admin           | admin, web                 | admin, web pod adresem              |
| Zdjęcie widoczne                           | admin           | admin, web                 | admin (bez zmiany), web pod adresem |

Zdjęcie nie zmienia stanu przepisu: `Recipe.changeImage` zwraca ten sam przepis z innym `imageUrl` i sprawdza tylko `isEditable()`, bez pełnych reguł zapisu (`Recipe.create`). Dzięki temu opublikowany przepis, który po zaostrzeniu reguł byłby niepełny, nadal może dostać zdjęcie. Przepis archiwalny nie zmienia zdjęcia, bo jest zamrożony. Plik wskazany przez archiwalny przepis zostaje w magazynie (stare plany dni nadal go pokazują).

## Przeliczanie porcji i makro

### Algorytm (`scaleRecipe`, `packages/domain/src/recipes/portion-calculator.ts`)

1. `ratio = porcje_docelowe / porcje_bazowe` (`Servings.ratioTo`).
2. Dla każdego składnika i każdego jego zamiennika liczymy `gramy = gramy_bazowe × ratio` (`Grams.multiply`).
3. Miara domowa: `ilość_miar = gramy / waga_miary_produktu` (bez zaokrągleń).
4. Makro wiersza: `wartość_na_100g × gramy / 100` (`Nutrition.forAmount`).
5. Sekcje (sos, dip…) przelicza ta sama proporcja: `ScaledSection` ma id, nazwę, przeliczone składniki z zamiennikami i kroki bez zmian (kroki się nie przeliczają). Porcje są jedne dla całego przepisu.
6. `totalNutrition` to suma makro **tylko składników**, z części głównej i ze wszystkich sekcji. Zamienniki są przeliczane, ale do sumy nie wchodzą.
7. `nutritionPerServing = totalNutrition / porcje_docelowe`.

Ten sam algorytm liczy makro posiłku w planie dnia, zawsze dla 1 porcji ([planowanie](planowanie.md#makro-posiłku-i-dnia)).

### Przykład z seeda: „Bulgur z indykiem i cukinią” (bazowo 2 porcje) → 3 porcje

`ratio = 3 / 2 = 1,5`. Przepis ma część główną i sekcję „Sos jogurtowy”. Dane produktów na 100 g: `packages/db/prisma/seed.ts`.

| Wiersz                                     | Gramy bazowe | Gramy dla 3 porcji | Miara (waga)   | Ilość miar (surowa) | Na ekranie             | kcal                  | B           | T           | W           |
| ------------------------------------------ | ------------ | ------------------ | -------------- | ------------------- | ---------------------- | --------------------- | ----------- | ----------- | ----------- |
| Filet z indyka (104 / 23 / 1,2 / 0)        | 300          | 450                | brak           | –                   | „450 g”                | 468                   | 103,5       | 5,4         | 0           |
| Kasza bulgur (342 / 12 / 1,3 / 76)         | 120          | 180                | szklanka 180 g | 1,0                 | „1 x szklanka (180 g)” | 615,6                 | 21,6        | 2,34        | 136,8       |
| Cukinia (17 / 1,2 / 0,3 / 3,1)             | 300          | 450                | sztuka 300 g   | 1,5                 | „1,5 x sztuka (450 g)” | 76,5                  | 5,4         | 1,35        | 13,95       |
| Oliwa z oliwek (884 / 0 / 100 / 0)         | 10           | 15                 | łyżeczka 5 g   | 3,0                 | „3 x łyżeczka (15 g)”  | 132,6                 | 0           | 15          | 0           |
| ↳ zamiennik: Olej rzepakowy                | 10           | 15                 | łyżeczka 5 g   | 3,0                 | „3 x łyżeczka (15 g)”  | (nie wchodzi do sumy) |             |             |             |
| Sos: Jogurt naturalny (61 / 4,3 / 2 / 6,2) | 150          | 225                | łyżka 20 g     | 11,25               | „11,5 x łyżka (225 g)” | 137,25                | 9,675       | 4,5         | 13,95       |
| Sos: Czosnek (149 / 6,4 / 0,5 / 33)        | 5            | 7,5                | ząbek 5 g      | 1,5                 | „1,5 x ząbek (8 g)”    | 11,175                | 0,48        | 0,0375      | 2,475       |
| Sos: Oliwa z oliwek                        | 5            | 7,5                | łyżeczka 5 g   | 1,5                 | „1,5 x łyżeczka (8 g)” | 66,3                  | 0           | 7,5         | 0           |
| **Suma (3 porcje)**                        |              |                    |                |                     |                        | **1507,425**          | **140,655** | **36,1275** | **167,175** |
| **Na 1 porcję**                            |              |                    |                |                     |                        | 502,475               | 46,885      | 12,0425     | 55,725      |

Część główna daje 1292,7 kcal (430,9 na porcję), sos 214,725 kcal (71,575 na porcję). Oliwa jest w obu częściach: ten sam produkt może wystąpić raz w każdej części.

Na ekranie po zaokrągleniu (`formatKcal`, `formatMacro`: liczby całkowite, Intl pl-PL):

- strona przepisu, makro na porcję: **502 kcal, B 47 g, T 12 g, W 56 g**. Makro na porcję jest takie samo dla 2 i 3 porcji, bo i suma, i dzielnik rosną o ten sam mnożnik;
- przy bazowych 2 porcjach kasza ma 120 g, czyli 0,667 szklanki, a ekran pokaże „0,5 x szklanka (120 g)”. `formatMeasure` zaokrągla do 0,5 i nie schodzi poniżej 0,5. Gramy w nawiasie są zawsze dokładne, ale też zaokrąglone do liczby całkowitej (7,5 g to „8 g”). To świadomy kompromis.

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

| Obiekt / pole             | Reguła                                                                                                                                 | Komunikat (przykład)                                                                                                                            | Typ     | Miejsce w kodzie                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------- |
| RecipeGroup.name          | 1–50 znaków, unikalna                                                                                                                  | „Grupa „X” już istnieje”                                                                                                                        | blokada | `recipe-group.ts`, `recipe-groups.ts`                                       |
| RecipeGroup usunięcie     | żaden przepis bez grupy, żaden szablon profilu jej nie używa                                                                           | „Nie można usunąć grupy „X”: …”                                                                                                                 | blokada | `PrismaRecipeGroupRepository.deleteIfUnused`, `DeleteRecipeGroup`           |
| Recipe.name               | 1–100 znaków (bez unikalności)                                                                                                         | „Nazwa przepisu nie może być pusta”                                                                                                             | blokada | `recipe.ts#validDetails`                                                    |
| Recipe.groupIds           | ≥ 1, bez powtórzeń, istnieją w bazie                                                                                                   | „Przepis musi należeć do co najmniej jednej grupy”, „Wybrana grupa nie istnieje (mogła zostać usunięta). Odśwież stronę.”                       | blokada | `recipe.ts`, `save-recipe.ts#assertGroupsExist`                             |
| Recipe czasy              | całkowite 0–1440, łączny ≥ przygotowania                                                                                               | „Czas łączny nie może być krótszy niż czas przygotowania”                                                                                       | blokada | `recipe.ts#assertMinutes`, `recipe-input.ts`                                |
| Recipe.baseServings       | całkowite 1–20                                                                                                                         | „Porcje: od 1 do 20”                                                                                                                            | blokada | `recipe-input.ts`, `Servings.of`                                            |
| Recipe kroki / wskazówki  | niepuste, ≤ 1000 znaków, ≤ 30 wierszy                                                                                                  | „Krok 2 nie może być pusty”                                                                                                                     | blokada | `recipe.ts#nonEmptyLines`, `recipe-input.ts`                                |
| Składnik                  | gramy > 0 (≤ 10 000), produkt raz w danej części, ≤ 50 składników na część                                                             | „Składnik 3: ten sam produkt nie może wystąpić w tej części przepisu dwa razy”, w formularzu „Ten produkt jest już wyżej w tej części przepisu” | blokada | `recipe.ts#validIngredients`, `recipe-input.ts#checkIngredientRows`         |
| Zamiennik                 | gramy > 0, inny niż składnik, raz przy składniku, ≤ 10                                                                                 | „Składnik 1, zamiennik 1: składnik nie może być zamiennikiem samego siebie”                                                                     | blokada | `recipe.ts#validIngredients`                                                |
| Sekcja: nazwa             | niepusta po przycięciu, unikalna w przepisie bez wielkości liter, bez limitu długości i liczby sekcji                                  | „Podaj nazwę sekcji, np. Sos czosnkowy”, „Sekcja o tej nazwie jest już wyżej”, w domenie „Sekcja „X” jest w przepisie dwa razy”                 | blokada | `recipe-input.ts#sectionInput`, `recipe.ts#validSections`                   |
| Sekcja: składniki i kroki | jak w części głównej (gramy, zamienniki, kroki niepuste, ≤ 1000 znaków, ≤ 30 kroków), każdy produkt raz w sekcji                       | „Sekcja „Dip”, składnik 1: gramatura musi być dodatnia”, „Sekcja „Dip”, krok 2 nie może być pusty”                                              | blokada | `recipe.ts#validSections`, `recipe-input.ts`                                |
| Produkt w przepisie       | nowy wiersz tylko z opublikowanym produktem (rola liczona w obrębie części, sekcja z zapisaną wersją po nazwie); miara z tego produktu | „Produkt „X” jest zarchiwizowany: nie można go dodać do przepisu”                                                                               | blokada | `recipe-products.ts#checkRecipeProducts`                                    |
| Zdjęcie: plik             | niepusty, typ JPEG / PNG / WebP (`File.type`), ≤ 10 MB                                                                                 | „Wybierz plik ze zdjęciem”, „Obsługiwane formaty: JPEG, PNG, WebP”, „Zdjęcie może mieć najwyżej 10 MB”                                          | blokada | `change-recipe-image.ts#SetRecipeImage`, `recipe-image-form.tsx#checkFile`  |
| Zdjęcie: zawartość        | format rozpoznany po treści (jpeg, png, webp), ≤ 50 Mpx                                                                                | „Plik nie jest poprawnym zdjęciem JPEG, PNG ani WebP”, „Zdjęcie ma za dużą rozdzielczość (najwyżej 50 Mpx)”                                     | blokada | `recipe-image-processing.ts#processRecipeImage`                             |
| Zdjęcie: zmiana           | przepis nie jest archiwalny; adres w bazie nie zmienił się w międzyczasie                                                              | „Nie można zmienić zdjęcia przepisu „X”: jest zarchiwizowany”, „Przepis zmienił się w międzyczasie…”                                            | blokada | `recipe.ts#assertImageChangeable`, `PrismaRecipeRepository.changeImage`     |
| Recipe.imageUrl           | niepusty (po przycięciu), ≤ 500 znaków                                                                                                 | „Adres zdjęcia nie może być pusty”, „Adres zdjęcia może mieć najwyżej 500 znaków”                                                               | blokada | `recipe-image.ts#validImageUrl`                                             |
| Nazwa pliku w adresie     | UUID przepisu, 16 znaków szesnastkowych, opcjonalny dopisek, `.webp`                                                                   | brak (404 „Nie ma takiego zdjęcia”)                                                                                                             | blokada | `presentation/recipe-image.ts#parseRecipeImageFileName`                     |
| Publikacja przepisu       | ≥ 1 składnik i ≥ 1 krok w części głównej, ≥ 1 składnik w każdej sekcji (kroki sekcji opcjonalne), wszystkie produkty opublikowane      | „Nie można opublikować przepisu „X”: sekcja „Dip”: dodaj co najmniej jeden składnik”                                                            | blokada | `recipe.ts#publicationIssues`, `recipe-products.ts#recipePublicationIssues` |

### Ostrzeżenie kcal zamiennika (nie blokuje zapisu)

- Funkcja: `checkSubstituteKcal` (`packages/domain/src/recipes/substitute-kcal.ts`).
- Wzór: kcal zamiennika dla jego gramów vs kcal składnika dla jego gramów. Podobne, gdy `|różnica| < 10` kcal (`MIN_SUBSTITUTE_KCAL_DIFFERENCE`) **lub** `odchylenie ≤ próg`.
- Próg: ustawienie `substituteKcalTolerancePercent`, domyślnie 10% ([ustawienia](ustawienia.md)).
- Gdzie widać: formularz przepisu, na żywo: „Inna kaloryczność niż składnik: zamiennik X kcal, składnik Y kcal (różnica Z%, próg P%).”. Dostępność jak przy ostrzeżeniu produktu (`SubstituteKcalWarning`, stały region `role="status"`).

Przykład z seeda: Jajecznica, zamiennik pieczywa. Chleb pełnoziarnisty 70 g ma 172,9 kcal, a chleb bezglutenowy 60 g ma 156 kcal. Różnica wynosi −16,9 kcal, odchylenie 9,8%. Przy progu 10% brak ostrzeżenia. Przy progu 9% ostrzeżenie pokaże „różnica 10 %”, bo `formatPercent` zaokrągla do całości.

## Zdjęcie potrawy: obróbka, nazwy plików i bezpieczeństwo

Decyzje i alternatywy: [ADR 008](../../decisions/008-recipe-images-garage.md). Tu tylko to, co dzieje się w kodzie.

### Obróbka przy wgraniu (`processRecipeImage`, tylko admin)

1. Format sprawdza `sharp` po treści pliku (`metadata().format` ∈ jpeg, png, webp), a nie po `File.type` z przeglądarki, który można podrobić. HEIC odpada, bo `sharp` go nie dekoduje.
2. `limitInputPixels` = 50 Mpx i `failOn: "error"`: plik, który po rozpakowaniu zająłby gigabajty, jest odrzucany („…za dużą rozdzielczość”), a uszkodzony daje „Plik nie jest poprawnym zdjęciem…”. Inne awarie (np. brak pamięci) trafiają do logu serwera (`console.error`), żeby nie wyglądały tylko na zły plik.
3. Oryginał jest dekodowany raz, od razu do szerokości 1600 px (z obrotem według EXIF, bez powiększania), w surowych pikselach. Pozostałe wersje liczone są z tego wyniku. Cztery niezależne dekodowania zdjęcia 50 Mpx zajęłyby naraz kilkaset MB w kontenerze admina.
4. Wersje: miniatura 192×192 (`fit: "cover"`, `position: attention`, czyli wycina najciekawszy fragment), szerokości 480, 960 i 1600 px w proporcjach oryginału. Wszystkie WebP, jakość 80. `sharp` nie przepisuje metadanych, więc położenie GPS z telefonu znika.

### Nazwy plików i adres w bazie

| Wersja     | Nazwa pliku w buckecie            | Gdzie używana                       |
| ---------- | --------------------------------- | ----------------------------------- |
| pełna 1600 | `<id przepisu>-<id wgrania>.webp` | adres zapisany w `Recipe.imageUrl`  |
| 960        | `<…>_960w.webp`                   | `src` zapasowy ekranu przepisu      |
| 480        | `<…>_480w.webp`                   | `srcSet` (telefon)                  |
| miniatura  | `<…>_192x192.webp`                | listy, karta posiłku, tabela admina |

- W bazie jest jeden adres: `/zdjecia/<id przepisu>-<id wgrania>.webp`. Pozostałe wersje to ten sam adres z dopiskiem przed rozszerzeniem (`recipeImageVariantSrc`), więc nie trzeba migracji ani dodatkowych kolumn.
- Identyfikator wgrania to 16 znaków szesnastkowych z `randomBytes(8)`, **nowy przy każdym wgraniu**. Plik o danej nazwie nigdy się nie zmienia (stąd `immutable` w cache), a sprzątanie po wgraniu (błąd zapisu, konflikt, podmiana) usuwa tylko pliki tego jednego wgrania. Pierwsza wersja nazywała pliki skrótem treści: to samo zdjęcie wgrane drugi raz (także równolegle) trafiało w pliki, na które wskazywał przepis, i sprzątanie mogło je skasować (błąd z review, ADR 008).
- Przy zdjęciu węższym niż 1600 px wersje 960 i pełna mogą mieć tę samą szerokość, a `srcSet` deklaruje 960w i 1600w: przeglądarka czasem pobierze większy plik, niż trzeba. Kadr jest stały (`object-cover`), więc zdjęcie wygląda poprawnie (znane ograniczenie, ADR 008).

### Serwowanie i bezpieczeństwo

- Przeglądarka nie łączy się z Garage: pliki serwuje Route Handler `/zdjecia/[plik]` w obu aplikacjach ([UC-W11](#uc-w11-plik-zdjęcia-potrawy-route-handler-zdjeciaplik)). Dzięki temu S3 nie jest wystawiony na zewnątrz, nie trzeba CORS ani podpisanych adresów.
- Nazwę z adresu waliduje jedno wyrażenie regularne (`parseRecipeImageFileName`), używane i przy odczycie, i przy usuwaniu (`recipeImageBaseNameFromUrl`). Zła nazwa (`../`, wielkie litery, inne rozszerzenie) nie trafia do S3 i daje 404.
- `X-Content-Type-Options: nosniff` i typ `image/webp` z magazynu: przeglądarka nie zgaduje typu treści.
- Klucze S3 są osobne: web ma tylko odczyt, admin odczyt i zapis. Web nie ładuje `sharp` ani kodu zapisu (fasada web dostaje `RecipeImageReader`, fasada admina `RecipeImageStore`). Konfiguracja `S3_*` jest czytana przy pierwszym użyciu, nie przy imporcie, bo `next build` nie zna sekretów ([przegląd](../przeglad.md#wymagania-niefunkcjonalne)).
- Granice modułów (Sheriff, ADR 007): porty magazynu leżą wprost w `packages/core/src/application/recipe-images.ts`, bo implementuje je `infrastructure`, które widzi tylko wspólne pliki `application/`. `infrastructure` może też importować `presentation` (nazwy plików są wspólne dla zapisu, odczytu i wyświetlania).

## Zapis przepisu w bazie

`PrismaRecipeRepository.save`:

1. Jedna `$transaction`.
2. Nowy przepis: `create`. Zmiana: `updateMany where { id, status: expected.status, updatedAt: expected.version }`. Jeśli `count === 0`, rzucany jest `ConflictError` („Przepis zmienił się w międzyczasie…”). To optymistyczna kontrola współbieżności na znaczniku `updatedAt`.
3. `deleteMany` + `createMany` grup.
4. `deleteMany` sekcji i składników (składniki sekcji i zamienniki usuwa kaskada, składniki części głównej usuwa jawny `deleteMany`), potem trzy `createMany`: sekcje (`RecipeSection`: id z domeny, `position`, `steps`), składniki wszystkich części (`sectionId` null dla części głównej, `position` liczone w obrębie części) i zamienniki. Id nadaje domena, więc nie trzeba zagnieżdżonych `create`: liczba zapytań nie zależy od liczby sekcji i składników, a duży przepis nie przekroczy limitu czasu interaktywnej transakcji Prisma. „Usuń i wstaw” omija unikalność produktu w części przy zamianie produktów między wierszami. Jest bezpieczne, bo nic spoza przepisu nie wskazuje na id składników ani sekcji (plan dnia wskazuje przepis). Miary produktu zapisuje się odwrotnie, po id (`upsert`), bo wskazują na nie przepisy.
5. Błąd FK (`P2003`, np. produkt usunięty w międzyczasie) jest zamieniany na `ConflictError`.

Sekcje w schemacie (`packages/db/prisma/schema.prisma`, migracja `20261210120000_recipe_sections`):

- `RecipeSection`: `recipeId` (kaskadowo z przepisem), `name`, `position`, `steps` (tablica tekstów). Kroki części głównej zostają w `Recipe.steps`.
- `RecipeIngredient.sectionId` (null = część główna). Klucz obcy jest złożony, `(sectionId, recipeId)` → `RecipeSection(id, recipeId)` (stąd `@@unique([id, recipeId])` w `RecipeSection`), więc składnik nie wskaże sekcji innego przepisu. Przy `sectionId` null Postgres klucza nie sprawdza (MATCH SIMPLE), więc część główna działa.
- Unikalność produktu w części: `@@unique([recipeId, sectionId, productId])` pilnuje sekcji, ale nie części głównej, bo w Postgresie NULL ≠ NULL. Część główną pilnuje indeks częściowy `RecipeIngredient_main_part_product_key` (`@@unique([recipeId, productId], where: { sectionId: null })`, preview Prisma `partialIndexes`, `previewFeatures` w `generator`). Dawny indeks `recipeId, productId` migracja usuwa. Reguła jest też w domenie (`validIngredients`), baza jest drugą linią obrony.
- Odczyt: `recipeInclude` ładuje wszystkie składniki i sekcje po `position`, a `toRecipe` rozdziela składniki po `sectionId` (`mappers.ts`). Istniejące przepisy po migracji nie mają sekcji, więc działają jak dawniej.

Zdjęcie (`PrismaRecipeRepository.changeImage`):

1. `save` nie zapisuje kolumny `imageUrl` (nowy przepis dostaje `NULL`, zmiana zostawia, co było). Dzięki temu zapis treści z formularza otwartego przed wgraniem zdjęcia nie cofnie zdjęcia.
2. `changeImage` to surowy SQL: `UPDATE "Recipe" SET "imageUrl" = … WHERE id = … AND "imageUrl" IS NOT DISTINCT FROM <stary adres> AND status <> 'ARCHIVED'`. To compare-and-set na adresie zdjęcia: jeśli ktoś w międzyczasie zmienił zdjęcie albo zarchiwizował przepis, `count === 0` i jest `ConflictError`.
3. Surowy SQL jest po to, żeby nie zmienić `updatedAt`: `updateMany` z Prismy ustawia `@updatedAt`, a to jest wersja formularza treści. Wgranie zdjęcia na stronie z otwartym formularzem dawałoby wtedy konflikt przy zapisie formularza.
4. Plik i baza nie są w jednej transakcji. Kolejność w use case'ie: nowe pliki → `changeImage` → usunięcie starych plików. Przy konflikcie usuwane są nowe pliki, a przy błędzie usuwania starych zostaje tylko osierocony plik. `pnpm db:seed` czyści bazę, ale nie magazyn ([otwarte pytania](../otwarte-pytania.md)).
5. Brak migracji: kolumna `Recipe.imageUrl` istniała wcześniej.

Zmiana statusu (`changeStatus`) to `updateMany where { id, status: from }`. Zmienia też `updatedAt`, więc formularz otwarty przed publikacją dostanie konflikt przy zapisie.

## Gdzie w kodzie

| Warstwa      | Pliki                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ekrany web   | `apps/web/src/app/przepisy/[id]/page.tsx`, `apps/web/src/features/recipes/*` (sekcje: `recipe-details.tsx`, `ingredient-list.tsx`, `recipe-steps.tsx`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Ekrany admin | `apps/admin/src/app/page.tsx`, `apps/admin/src/app/przepisy/**`, `apps/admin/src/app/grupy/page.tsx`, `apps/admin/src/features/recipes/*` (sekcje: `sections-editor.tsx`, `recipe-form.tsx`, `ingredients-editor.tsx`, `line-list-editor.tsx`, `actions.ts`), `apps/admin/src/features/recipe-groups/*`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Use case'y   | `packages/core/src/application/recipes/*` (wejście z sekcjami: `recipe-input.ts`, zapis `save-recipe.ts`, DTO `dto.ts`): moduły `published-recipes-module.ts`, `recipe-groups-reading-module.ts` (web), `recipe-administration-module.ts`, `recipe-groups-module.ts` (admin)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Domena       | `packages/domain/src/recipes/recipe.ts` (`RecipeSection`, `validSections`, `allIngredients`, `publicationIssues`), `recipe-products.ts` (`checkRecipeProducts`, `allParts`), `portion-calculator.ts` (`ScaledSection`), `nutrition-preview.ts`, `substitute-kcal.ts`, `recipe-group.ts`; `packages/domain/src/shared/servings.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Zdjęcia      | Use case'y: `packages/core/src/application/recipes/change-recipe-image.ts` (`SetRecipeImage`, `RemoveRecipeImage`), `read-recipe-image.ts`; porty `packages/core/src/application/recipe-images.ts`. Domena: `packages/domain/src/recipes/recipe-image.ts` (limity, formaty). Magazyn: `packages/core/src/infrastructure/storage/*` (`recipe-image-processing.ts`, `s3-recipe-image-reader.ts`, `s3-recipe-image-store.ts`). Fasady: `packages/core/src/composition/image-storage.ts` (odczyt web, ustawienia `S3_*`), `admin-image-storage.ts` (odczyt, zapis i obróbka admina). Nazwy i adresy: `packages/core/src/presentation/recipe-image.ts`. Ekrany: `packages/ui/src/recipe-photo.tsx`, `apps/admin/src/features/recipes/recipe-image-form.tsx`, trasy `apps/web/src/app/zdjecia/[plik]/route.ts` i `apps/admin/src/app/zdjecia/[plik]/route.ts` |
| Baza         | `Recipe`, `RecipeGroupMember`, `RecipeSection`, `RecipeIngredient`, `IngredientSubstitute`, `RecipeGroup`; migracja `20261210120000_recipe_sections`; `prisma-recipe-repository.ts`, `mappers.ts`, `prisma-recipe-group-repository.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Przeglądarka | `previewNutritionPerServing`, `previewSubstituteKcal` w `packages/core/src/preview.ts`; formatowanie `packages/core/src/presentation/format.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

## Na rozmowie

- Przeliczanie porcji to jedna czysta funkcja domeny (`scaleRecipe`): mnożnik, gramy, makro z wartości na 100 g, suma tylko ze składników. Gramy są źródłem prawdy, miara domowa i zaokrąglenia to tylko prezentacja.
- Grupy to etykiety, nie kategorie: pierwszą wersję (jedna grupa, ręczna kolejność) cofnąłem po rozmowie z właścicielem produktu ([decyzja 3](../decyzje.md), historia STAR 1 w [rozmowie](../rozmowa.md)).
- Ekran przepisu pokazuje stale „Zalecaną liczbę porcji”, a nie samą liczbę bazową tylko po zmianie licznika (jak w pierwszej wersji, „Przepis bazowo”): przy daniu na kilka osób warto widzieć, ile porcji autor przepisu miał na myśli i do czego wrócić.
- Największy zysk dla admina z list wyboru to wyszukiwanie produktu w składniku po fragmencie nazwy, bo to najczęstsza czynność przy tworzeniu przepisów.
- Zdjęcie ma osobny formularz, a nie pole w formularzu przepisu. Dzięki temu dodanie zdjęcia nie wymaga kompletnego przepisu ani nie koliduje z edycją treści, a plik wysyła się od razu. Koszt: zdjęcie nowego przepisu dodaje się dopiero po zapisie szkicu ([decyzja 13](../decyzje.md)).
- Sos czy dip to sekcja przepisu, a nie osobny przepis. Wybrałem to, bo posiłek w planie to jeden przepis, a sos się je razem z daniem: jego kalorie muszą wejść do planu dnia, a gramy do jednej listy do odważenia. Koszt: nowa tabela w bazie i karty sekcji w adminie. Zdecydowałem też bez limitów liczby i długości nazw, bo admin jest zaufany ([decyzja 15](../decyzje.md)).
