# Katalog: produkty i miary

Kontekst `catalog` w kodzie: `packages/domain/src/catalog`, `packages/core/src/application/catalog`. Tylko w adminie (moduł `catalog` fasady admina). Web widzi produkty pośrednio, w przepisach.

## Po co

Produkt to budulec przepisów: nazwa, wartości odżywcze na 100 g i miary domowe z wagą. Z produktów liczą się kalorie każdego przepisu i każdego dnia planu, więc katalog musi mieć poprawne i stabilne dane. Stąd limity fizyczne, ostrzeżenie o niespójnych kaloriach, zamrożenie opublikowanych produktów i słownik nazw miar zamiast wolnego tekstu.

## Reguły

| Reguła                                                                                                                                                                                            | Dlaczego biznes tego chce                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wartości odżywcze zawsze na 100 g. Kcal do 900, każde makro i suma makro do 100 g (`docs/architecture.md`, `packages/domain/src/catalog/product.ts`)                                              | Wartości fizycznie niemożliwe od razu zdradzają błąd we wpisie                                                                                                                                                                           |
| Ostrzeżenie (nie blokada), gdy kcal odbiegają od wyliczonych z makro (4/4/9 kcal na gram) o więcej niż próg, różnice poniżej 10 kcal pomijane (`packages/domain/src/catalog/kcal-consistency.ts`) | Etykiety bywają zaokrąglone, a błonnik zaniża wynik. Blokada zatrzymałaby poprawne dane, ostrzeżenie łapie literówki. Pokazuje się na żywo pod polami; wartości ponad limity zapisu nie dostają ostrzeżenia, bo wtedy i tak odmówi zapis |
| Cykl życia tylko do przodu: szkic → opublikowany → archiwalny (`docs/architecture.md`, decyzja 2026-11-27)                                                                                        | Historia się nie zmienia, a stan produktu jest zawsze jednoznaczny                                                                                                                                                                       |
| Opublikowanego produktu nie edytujemy. Poprawka to nowy produkt i archiwizacja starego (`product.ts`: „Nie można edytować produktu…: nie jest szkicem”, [decyzja 6](../decyzje.md))               | Produkt jest budulcem wielu przepisów i planów. Cicha zmiana makro przestawiłaby liczby w miejscach, których admin nie widzi                                                                                                             |
| Archiwalny produkt zostaje w istniejących przepisach, ale nie trafia do nowych (`packages/domain/src/recipes/recipe-products.ts`)                                                                 | Wycofanie produktu nie może psuć gotowych przepisów                                                                                                                                                                                      |
| Nazwy miar ze słownika, nie wolny tekst. Usunąć można tylko nieużywaną (lessons 2026-11-30)                                                                                                       | Wolny tekst daje „łyżka”, „Łyżka” i „lyzka” jako trzy różne miary                                                                                                                                                                        |
| Każda miara najwyżej raz na produkt, waga > 0 (`product.ts`). Waga jest przy produkcie, nie w słowniku                                                                                            | Jednoznaczne przeliczenie gramów na miarę. Łyżka mąki to nie łyżka oleju                                                                                                                                                                 |
| Miary produktu są pokazywane w kolejności alfabetycznej nazw (`toProduct` w `packages/core/src/infrastructure/prisma/mappers.ts`, `sortByName`)                                                   | Stała kolejność w formularzu i w edytorze składników. Kosztem jest to, że po zapisie miary mogą stać inaczej, niż je wpisano                                                                                                             |
| Szkic produktu edytuje jeden admin: „ostatni zapis wygrywa”, bez kontroli wersji treści ([drobne ustalenia](../decyzje.md#drobne-ustalenia))                                                      | Kontrola wersji nie jest potrzebna przy jednym autorze. Zmiany statusu są chronione                                                                                                                                                      |

## Przypadki użycia

Wspólny wzorzec błędów (`toFormError`) jest w [przeglądzie](../przeglad.md#błędy-i-walidacja).

### UC-A1. Przegląd i filtrowanie produktów

- Aktor: admin. Cel: znaleźć produkt w katalogu.
- Scenariusz: `/produkty?szukaj=&status=` → `catalog.products.list` (wszystkie statusy, po nazwie, z liczbą przepisów używających produktu). Nieznany status w adresie oznacza brak filtra.
- Filtry (`features/products/product-filters.tsx`): pole „Szukaj” i lista statusu (`Select` z `name="status"`, `defaultValue` z adresu, opcje `STATUS_SELECT_OPTIONS` z `features/status/status.ts`) to formularz GET (`next/form`). Wysyłka tylko przyciskiem „Filtruj”, zmiana listy niczego nie wysyła. Szczegóły zachowania filtrów (`key`, przedrostki id, stan przed hydratacją) w [interfejsie](../przekrojowe/interfejs.md#filtry-list-w-adminie).
- Gdzie: `apps/admin/src/app/produkty/page.tsx` → `features/products/product-filters.tsx`, `features/products/product-table.tsx` → `ListProducts` (`packages/core/src/application/catalog/list-products.ts`).

### UC-A2. Utworzenie produktu

- Aktor: admin. Cel: dodać składnik bazowy z makro na 100 g.
- Scenariusz główny:
  1. `/produkty/nowy`: nazwa, kcal, białko, tłuszcze, węglowodany (przecinek dozwolony: „2,5”), miary ze słownika z wagą. Miara w wierszu to `Select` (placeholder „Wybierz miarę…”). Ostrzeżenie kcal liczy się na żywo jak w UC-A3. Pod listą miar jest link „słowniku miar” (`DictionaryLink`, nowa karta): po dodaniu miary i powrocie do karty lista w wierszach odświeża się sama (`loadMeasureUnitsAction`), a wpisane pola zostają ([Linki do słowników](../przekrojowe/interfejs.md#linki-do-słowników-z-formularzy-admina)).
  2. Akcja czyta `measureUnitId`, `measureId` i `measureGrams` przez `formData.getAll` i paruje je po indeksie, więc każdy wiersz musi wysłać wszystkie trzy wartości, także pustą. Wiersz ma własny ukryty `<input name="measureUnitId">` z wartością `row.unitId` albo `""`, gdy nie ma jej w `unitOptions`, a `Select` nie dostaje `name` (`features/products/product-form.tsx`). Powód: `Select` z `name` nie wysyła nic dla wartości spoza listy (np. miara usunięta ze słownika), co przesunęłoby kolejne wiersze. Wiersz z `""` kończy się błędem „Wybierz miarę” przy polu `measures.N.unitId`.
  3. `createProductAction` → `catalog.products.create`: zod, unikalność nazwy, nazwy miar ze słownika, `Product.draft` (pełne niezmienniki), zapis.
  4. `redirect("/produkty/<id>?dodano=1")`.
- Błędy:
  - „Podaj nazwę produktu”, „Kalorie: najwyżej 900”, „Białko: podaj liczbę, np. 2,5”, „Waga miary musi być większa od 0”, „Ta miara jest już wyżej na liście”.
  - Domena: „Suma białka, tłuszczów i węglowodanów nie może przekroczyć 100 g na 100 g”.
  - „Produkt „X” już istnieje” (pole `name`).
  - Miara usunięta w międzyczasie: „Wybrana miara nie istnieje w słowniku (mogła zostać usunięta)”.
- Wynik: produkt w stanie `DRAFT` z miarami.
- Gdzie: `apps/admin/src/features/products/new-product-form.tsx` → `actions.ts#createProductAction` → `CreateProduct` (`packages/core/src/application/catalog/save-product.ts`) → `Product.draft` (`packages/domain/src/catalog/product.ts`).

### UC-A3. Edycja szkicu produktu i kontrola kcal

- Aktor: admin. Cel: poprawić produkt przed publikacją.
- Warunki wstępne: produkt jest szkicem (formularz pokazuje się tylko przy `can.edit`).
- Scenariusz główny:
  1. `/produkty/<id>` → `catalog.products.get`: produkt, przepisy, które go używają, `kcalCheck` (`checkKcalConsistency` z progiem z ustawień) i dozwolone operacje `can`.
  2. Zapis → `catalog.products.update` → `product.update(details)` → `save(product, expectedStatus)`.
  3. `refresh()`, „Zapisano zmiany.”.
  4. Ostrzeżenie kcal jest **na żywo**, przed zapisem: `ProductForm` na każdą zmianę pól kalorii, białka, tłuszczów i węglowodanów woła `previewProductKcal(pola, kcalTolerancePercent)` (`packages/core/src/preview.ts`) i przekazuje wynik do `KcalWarning variant="live"`. Próg (`productKcalTolerancePercent`) dostarcza serwer: strona produktu z `product.kcalCheck.tolerancePercent`, strona nowego produktu z `settings.get` (`new-product-form.tsx`). W widoku tylko do odczytu (produkt opublikowany lub archiwalny) ostrzeżenie liczy serwer z zapisanych wartości (`kcalCheck` z `GetProduct`) i pokazuje je pod wartościami odżywczymi (`KcalWarning variant="saved"`).
- Błędy:
  - Edycja nieszkicu (spreparowany POST): „Nie można edytować produktu „X”: nie jest szkicem”.
  - Miara spoza produktu: „Miara „X” nie należy do tego produktu”.
  - Status zmieniony w innej karcie: „Produkt zmienił się w międzyczasie (albo został usunięty). Odśwież stronę.” (`ConflictError`, `prisma-product-repository.ts`).
- Ostrzeżenie (nie blokada): „Sprawdź kalorie: nie zgadzają się z makroskładnikami.” z wartościami wpisanymi i wyliczonymi („Wpisano X, a z makro (4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu) wychodzi Y (różnica Z%). Próg ostrzeżenia: P%”). Wariant `live` dopisuje „(z ustawień)” i nie ma linku do ustawień (przejście gubiłoby niezapisane pola, [decyzja 8](../decyzje.md)), wariant `saved` ma link „ustawieniach”.
- Kiedy podgląd milczy (`previewProductKcal` zwraca `null`): któreś pole puste lub niepoprawne (`fieldNumber`), wartości przekraczają limity zapisu (`isPlausiblePer100g`, ta sama reguła co `assertPlausiblePer100g`: podgląd nie ostrzega, gdy zapis i tak odrzuci wartości), albo próg z bazy jest niepoprawny (`validTolerance`: nieskończony lub ujemny, możliwy tylko po ręcznym wpisie w bazie; zamiast rzucać z domeny w trakcie renderu, podgląd się wyłącza).
- Dostępność: `KcalWarning variant="live"` ma stale obecny w DOM region `<p role="status" className="sr-only">` z samym tytułem (czytniki ekranu pomijają region, który pojawia się od razu z treścią; liczby zmieniają się z każdym klawiszem i zasypałyby ogłoszeniami). Widoczny tytuł ma wtedy `aria-hidden`, żeby nie był czytany drugi raz. Ten sam wzorzec ma ostrzeżenie zamiennika w [przepisach](przepisy.md).
- Wynik: zmienione wartości. Miara z tą samą pozycją słownika zachowuje id (przepisy jej nie tracą). Usunięta miara → przepisy dostają `measureId = null` i pokazują same gramy. Po zapisie miary wracają posortowane po nazwie.
- Gdzie: `apps/admin/src/app/produkty/[id]/page.tsx` → `features/products/product-details.tsx`, `product-form.tsx` → `actions.ts#updateProductAction` → `GetProduct`, `UpdateProduct` → `Product.update`. Ostrzeżenie: `features/products/kcal-warning.tsx` (`KcalWarning`), na żywo `previewProductKcal` (`packages/core/src/preview.ts`), z zapisanych wartości `GetProduct` → `toKcalCheckDto` (`packages/core/src/application/catalog/kcal-check-dto.ts`, jedno mapowanie dla serwera i podglądu; `finiteOrNull` zamienia `Infinity` na `null`, bo JSON go nie zna; `KcalCheckDto.enteredKcal` to wpisane kcal) → `checkKcalConsistency` (`packages/domain/src/catalog/kcal-consistency.ts`).

### UC-A4. Publikacja, archiwizacja i usunięcie produktu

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

### UC-A5. Słownik miar (lista, dodanie, zmiana nazwy, usunięcie)

- Aktor: admin. Cel: jedna nazwa „łyżka” zamiast „Łyżka” / „lyzka” (`tasks/lessons.md`).
- Scenariusz: `/miary` → `measureUnits.list` (z liczbą produktów) → dodaj / zmień nazwę / usuń.
- Błędy:
  - „Podaj nazwę miary”, „Nazwa miary: najwyżej 50 znaków”, „Miara „X” już istnieje”.
  - Usunięcie używanej: „Nie można usunąć miary „X”: używa jej 3 produkty”.
- Wynik: zmiana nazwy działa od razu we wszystkich produktach i przepisach, bo trzymają id.
- Gdzie: `apps/admin/src/app/miary/page.tsx` → `features/measures/*` → `packages/core/src/application/catalog/measure-units.ts` → `MeasureUnit` (`packages/domain/src/catalog/measure-unit.ts`).

## Cykl życia produktu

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

## Walidacje

| Obiekt / pole                     | Reguła                                             | Komunikat (przykład)                                                                                                     | Typ     | Miejsce w kodzie                                                               |
| --------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------ |
| Product.name                      | 1–100 znaków, unikalna bez wielkości liter         | „Podaj nazwę produktu”, „Produkt „X” już istnieje”                                                                       | blokada | `product-input.ts`, `Product` `validDetails`, `save-product.ts#assertNameFree` |
| Product kcal / makro na 100 g     | kcal ≤ 900, każde makro ≤ 100, suma makro ≤ 100    | „Kalorie na 100 g nie mogą przekroczyć 900”, „Suma białka, tłuszczów i węglowodanów nie może przekroczyć 100 g na 100 g” | blokada | `product.ts#assertPlausiblePer100g`                                            |
| Product.measures                  | waga > 0, miara ze słownika raz, unikalne id       | „Miara „X” musi mieć dodatnią wagę”, „Miara „X” jest podana dwa razy”                                                    | blokada | `product.ts#validMeasures`, `product-input.ts`                                 |
| Miara produktu (wiersz bez miary) | `unitId` to uuid                                   | „Wybierz miarę”                                                                                                          | blokada | `packages/core/src/application/catalog/product-input.ts`                       |
| Product.status                    | edycja tylko szkicu, przejścia tylko do przodu     | „Nie można edytować produktu „X”: nie jest szkicem”                                                                      | blokada | `Product.update/publish/archive`                                               |
| MeasureUnit.name                  | 1–50 znaków, unikalna; usunięcie tylko nieużywanej | „Nie można usunąć miary „X”: używa jej 2 produkty”                                                                       | blokada | `measure-unit.ts`, `measure-units.ts`                                          |

### Ostrzeżenie kcal produktu (nie blokuje zapisu)

- Funkcja: `checkKcalConsistency` (`packages/domain/src/catalog/kcal-consistency.ts`).
- Wzór: `oczekiwane = 4·B + 9·T + 4·W` (współczynniki to wyeksportowana stała `KCAL_PER_GRAM` z domeny, ta sama, z której `MAX_KCAL_PER_100G` w `product.ts` liczy się jako `KCAL_PER_GRAM.fat * 100` = 900), `odchylenie = |kcal − oczekiwane| / oczekiwane`. Zgodne, gdy `|różnica| < 10` kcal (`MIN_KCAL_DIFFERENCE`) **lub** `odchylenie ≤ próg`.
- Tekst „4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu” w ostrzeżeniu (`kcal-warning.tsx`) i w podpowiedzi progu w ustawieniach buduje `formatKcalPerGram()` (`packages/core/src/presentation/format.ts`) ze stałej `KCAL_PER_GRAM`, więc współczynniki są w jednym miejscu. Funkcja zakłada współczynniki całkowite i najwyżej dwa makro o tej samej wartości.
- Próg: ustawienie `productKcalTolerancePercent`, domyślnie 15% ([ustawienia](ustawienia.md)).
- Gdzie widać: formularz produktu na żywo (`previewProductKcal`) i widok do odczytu z zapisanych wartości (UC-A3).

Przykłady z seeda (`packages/db/prisma/seed.ts`):

- Szpinak: 23 kcal, a z makro wychodzi 29,6. Odchylenie to 22%, ale różnica −6,6 kcal jest mniejsza niż 10, więc brak ostrzeżenia.
- Kasza bulgur: 342 kcal vs 363,7. Odchylenie 6%, czyli poniżej 15%, więc brak ostrzeżenia.

## Gdzie w kodzie

| Warstwa      | Pliki                                                                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ekrany       | `apps/admin/src/app/produkty/**`, `apps/admin/src/app/miary/page.tsx`, `apps/admin/src/features/products/*`, `apps/admin/src/features/measures/*`, `features/forms/dictionary-link.tsx` (link do słownika miar, odświeżanie listy po powrocie) |
| Use case'y   | `packages/core/src/application/catalog/*` (moduł `catalog-module.ts`: `products` 7 operacji, `measureUnits` 4)                                                                                                                                 |
| Domena       | `packages/domain/src/catalog/product.ts`, `measure-unit.ts`, `kcal-consistency.ts` (`KCAL_PER_GRAM`)                                                                                                                                           |
| Baza         | `Product`, `HouseholdMeasure`, `MeasureUnit`; `prisma-product-repository.ts`, mapper `toProduct` w `mappers.ts`                                                                                                                                |
| Przeglądarka | `previewProductKcal` w `packages/core/src/preview.ts`                                                                                                                                                                                          |

## Na rozmowie

- Katalog to miejsce, gdzie pilnuję jakości danych: limity fizyczne na 100 g blokują zapis, a niespójne kalorie tylko ostrzegają, bo etykiety bywają zaokrąglone.
- Opublikowany produkt jest zamrożony, bo jest współdzielony przez przepisy i plany. Poprawka to nowy produkt i archiwizacja starego ([decyzja 6](../decyzje.md)).
- Ostrzeżenie liczy się na żywo w przeglądarce tą samą funkcją domeny co na serwerze, bez kopii logiki w formularzu ([decyzja 8](../decyzje.md)).
