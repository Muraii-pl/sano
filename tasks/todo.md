# Bieżące zadanie: core podzielony na konteksty i fasady aplikacji

Status: **zrobione, czeka na akceptację** (2026-12-01): kroki 1–6, review poprawione. Niezacommitowane. Kierunek wybrany przez użytkownika: „Konteksty + osobne fasady”.

## Cel

`packages/core/src/container.ts` to dziś płaski obiekt z 26 use case'ami dla obu aplikacji: nie widać kontekstów (katalog, przepisy, ustawienia), web ma dostęp do zapisu (np. `deleteProduct`), a tworzenie repozytoriów miesza się z rejestracją use case'ów. Po zmianie: moduł na kontekst z jawnymi zależnościami i dwie fasady, web tylko z odczytem opublikowanych przepisów, admin z zarządzaniem. Bez zmian w domenie, use case'ach, bazie i zachowaniu aplikacji.

## Plan

- [x] 1. **Infrastruktura:** `infrastructure/prisma/repositories.ts`: `createPrismaRepositories(prisma)` → `{ products, measureUnits, recipes, recipeGroups, settings }` (typ `Repositories`). Jedno miejsce, które zna implementacje Prisma.
- [x] 2. **Moduły kontekstów** (fabryki, każda bierze tylko potrzebne repozytoria):
  - `application/catalog/catalog-module.ts` → `{ products: { list, get, create, update, publish, archive, delete }, measureUnits: { list, create, rename, delete } }`;
  - `application/recipes/recipes-module.ts` → `{ published: { list, details }, admin: { list, form, create, update, publish, archive, delete }, groups: { list, create, rename, delete } }`;
  - `application/settings/settings-module.ts` → `{ get, update }`.
- [x] 3. **Fasady (composition root):** `composition/web.ts` → `getWebCore()` = `{ recipes: published, recipeGroups: { list } }`; `composition/admin.ts` → `getAdminCore()` = `{ catalog, recipes: admin, recipeGroups, settings }`. Wspólny leniwy singleton repozytoriów (połączenie z bazą dopiero przy pierwszym użyciu, nie podczas `next build`). Osobne wejścia pakietu `@sano/core/web` i `@sano/core/admin` (oba `server-only`); `@sano/core` zostaje dla typów DTO, błędów i stałych. `container.ts` znika.
  - Weryfikacja: typecheck core; skrypt w scratchpadzie woła obie fasady.
- [x] 4. **Aplikacje:** 26 wywołań w 22 plikach (admin 19, web 3) na nowe ścieżki, np. `getAdminCore().recipes.publish.execute(...)`, `getWebCore().recipes.details.execute(...)`. Reguła ESLint `no-restricted-imports` w `apps/web`: zakaz `@sano/core/admin` (i odwrotnie w adminie `@sano/core/web`), żeby granica była sprawdzana, a nie tylko opisana.
  - Weryfikacja: lint, typecheck; próba importu `@sano/core/admin` w web daje błąd lintera.
  - Wynik kroków 1–4 (2026-12-01): `application/repositories.ts` (zestaw portów) + `infrastructure/prisma/repositories.ts`; moduły `catalog-module.ts`, `recipes-module.ts` (trzy fabryki: `createPublishedRecipes`, `createRecipeAdministration`, `createRecipeGroups`, żeby web tworzył tylko swoje), `settings-module.ts`; `composition/{repositories,web,admin}.ts`, wejścia `@sano/core/web` i `@sano/core/admin`; `container.ts` usunięty. 17 plików w aplikacjach przepiętych (26 wywołań). ESLint: web nie importuje `@sano/core/admin` ani `@sano/db`, admin nie importuje `@sano/core/web` ani `@sano/db` (próbny import daje błąd). Skrypt `facades.mts` 6/6 (web: 3 operacje odczytu, admin: 24), typecheck i lint czyste, wszystkie strony 200, Playwright `step7` 23/23 przez fasady.
- [x] 5. **Dokumentacja:** `CLAUDE.md` (root: „aplikacje wołają tylko `getCore()`”), `packages/core/CLAUDE.md`, `apps/web/CLAUDE.md`, `apps/admin/CLAUDE.md`, `docs/architecture.md` (moduły i przepływ danych, diagram serwer / przeglądarka z rozmowy 2026-11-30), nowy ADR 004 (moduły kontekstów i fasady aplikacji: dlaczego, alternatywy).
  - Wynik (2026-12-01): ADR 004 (kontekst, decyzja, konsekwencje, alternatywy: jeden `getCore()` z modułami, osobny serwis API, kontener DI); ADR 001 ze statusem „uzupełniona przez ADR 004”; `architecture.md`: tabela modułów i przepływ danych z diagramem przeglądarka → serwer Next → fasada → core → domena / Prisma; `CLAUDE.md` (root, core, web, admin): fasady, nowy use case, granica pilnowana przez ESLint, skrypty weryfikacyjne przez `composition/*`. Brak odwołań do `getCore` / `container.ts` poza historią w `tasks/`.
- [x] 6. **Domknięcie:** build obu aplikacji bez bazy, regresja Playwright (`step4`–`step7`, `live`, `review-ui`) i skryptów, `/review`.
  - Wynik (2026-12-01): lint, typecheck, format czyste; `next build` admina i web z błędnym `DATABASE_URL` przechodzi. Regresja: `facades` 6/6, `review-fixes` 17/17, Playwright `step4` 18/18, `step5` 25/25, `step6` 24/24, `live` 14/14, `step7` 23/23, `review-ui` 12/12. `step3.mts` (stary skrypt z CRUD) przechodzi do miejsca, w którym zakłada publikację szkicu z archiwalnym zamiennikiem: od decyzji R2 to celowo zablokowane, pokrywa to `review-fixes`. Review (2026-12-01): bez błędów zmieniających zachowanie; poprawione:
    - R1: ESLint łapał tylko importy statyczne. Dodane: wzorzec ścieżek do źródeł `packages/(core|db)/` i `no-restricted-syntax` na dynamiczne `import()` fasady drugiej aplikacji i `@sano/db`; sprawdzone próbnymi importami (statyczny, typ, reeksport, ścieżka, dynamiczny: wszystkie błąd; własna fasada OK). Zdanie w ADR 004 poprawione.
    - R2 + D4: fasada web ładowała kod admina (wspólny plik modułu przepisów). Podział: `published-recipes-module.ts`, `recipe-administration-module.ts`, `recipe-groups-reading-module.ts` (+ `list-recipe-groups.ts`), `recipe-groups-module.ts`; `RECIPE_LIST_LIMITS` w `recipe-limits.ts` (bez zod). Graf importów fasady web: tylko odczyt przepisów i grup + repozytoria.
    - D1 (ADR: `settings` w katalogu), D2 (`CatalogModule` usunięty), D3/D5 (JSDoc: trzy fabryki przepisów, `recipes.list` w adminie ≠ w web), D7 (nazwa w planie).
    - D6 → zadanie po MVP (lista „Kolejne zadania”).

## Pliki

- core: `infrastructure/prisma/repositories.ts`, `application/{catalog,recipes,settings}/*-module.ts`, `composition/{web,admin,repositories}.ts`, usunięty `container.ts`, `index.ts`, `package.json` (exports)
- apps: 19 plików admina, 3 web, `eslint.config.*` obu aplikacji
- docs: jw. + `docs/decisions/004-core-modules-and-facades.md`

## Ryzyka

- Duży diff mechaniczny w aplikacjach: robię go po kroku 3, gdy typy fasad są gotowe, więc typecheck wskaże każde miejsce.
- Nazwy use case'ów w modułach (`recipes.admin.form`) są krótsze niż klasy (`GetRecipeForm`): klasy zostają, zmienia się tylko ścieżka wywołania.
- Skrypty weryfikacyjne w scratchpadzie importują `container.ts`: przepiszę je na fasady.

## Pytania (odpowiedź 2026-12-01: wszystkie propozycje przyjęte)

1. **Nazwy i wejścia:** `getWebCore()` z `@sano/core/web` i `getAdminCore()` z `@sano/core/admin`. OK?
2. **Web a grupy:** web dostaje tylko `recipeGroups.list` (używa go lista przepisów). Bez zapisu. OK?
3. **ADR 004:** czy zapisać tę decyzję jako osobny ADR (proponuję tak, bo zmienia zasadę z ADR 001: „aplikacje wołają tylko `getCore()`”)?

---

# Zakończone: CRUD przepisów w adminie (2026-11-30)

Wszystkie kroki zrobione, review przeprowadzone i poprawione (krok 8). Niezacommitowane.

## Cel

Admin dodaje i edytuje przepisy: nazwę, grupy, czasy, bazową liczbę porcji, składniki (produkt, gramy, miara domowa, kolejność) z zamiennikami, kroki i wskazówki. Przepis ma cykl życia jak produkt (szkic → opublikowany → archiwalny) i web pokazuje tylko opublikowane. Zamiennik dostaje ostrzeżenie, gdy jego kcal odbiega od składnika o więcej niż próg z ustawień. Zdjęcie potrawy to osobne zadanie.

## Ustalone wcześniej

- Status szkic / opublikowany / archiwalny, istniejące przepisy → opublikowane (jak produkty).
- Składnik i zamiennik: tylko **opublikowany** produkt (`Product.isAvailableForNewRecipes()`); archiwalny zostaje w przepisie, który już go ma, ale nie da się go dodać na nowo.
- Miara składnika i zamiennika tylko z miar danego produktu.
- Co najmniej jedna grupa, wybór wielu.
- Przepis z archiwalnym produktem oznaczony na liście w adminie; na stronie produktu link do przepisu (TODO w `product-details.tsx`).
- Ostrzeżenie kcal zamiennika z progiem w ustawieniach (domyślnie 10%), reguła w domenie.

## Plan

- [x] 1. **Baza (zmiana schematu, zaakceptowana 2026-11-30):** enum `RecipeStatus { DRAFT, PUBLISHED, ARCHIVED }` i `Recipe.status` (domyślnie `DRAFT`). Migracja ustawia istniejącym przepisom `PUBLISHED`; seed tworzy opublikowane.
  - Weryfikacja: migracja, generate, seed, restart dev; `select status, count(*)`.
  - Wynik: migracja `20261130181543_recipe_status` (3 przepisy → `PUBLISHED`, po seedzie też 3 × `PUBLISHED`); typecheck, lint, format czyste; web `/` i `/przepisy/<id>` oraz admin `/` → 200.
- [x] 2. **Domena** (+ adapter Prisma w core, żeby core implementował rozszerzony port):
  - `Recipe`: status, `draft` / `update` / `publish` / `archive`, `isEditable` (szkic i opublikowany), `canBeDeleted` (szkic), `isListedInApp` (opublikowany), `isViewableInApp` (opublikowany i archiwalny), `publicationIssues()` (≥ 1 składnik i ≥ 1 krok, pilnowane też przy edycji opublikowanego); niezmienniki: nazwa 1–100, czasy całkowite 0–1440 min, łączny ≥ przygotowania, kroki i wskazówki przycięte i niepuste, gramy > 0, produkt raz w przepisie, zamiennik ≠ składnik i raz na składnik, unikalne id;
  - `checkRecipeProducts(details, products, previousProductIds)` → lista naruszeń ze ścieżkami pól (`ingredients.2.productId`, `….substitutes.1.measureId`): produkt istnieje, nowy tylko opublikowany (archiwalny / szkic zostaje, jeśli przepis już go miał), miara należy do produktu;
  - `checkSubstituteKcal`: kcal zamiennika dla jego gramów vs kcal składnika; bez ostrzeżenia poniżej 10 kcal różnicy (jak przy produkcie);
  - `AppSettings.substituteKcalTolerancePercent` (domyślnie 10%);
  - port `RecipeRepository`: `findAll({ groupId, status, query })`, `save(recipe, expectedStatus?)`, `delete(id, expectedStatus)`. **Zmiana względem planu:** bez `findUsingProduct` (jest już `ProductRepository.usages`); składniki i zamienniki zapisywane „usuń i wstaw” w transakcji zamiast po id: nic poza przepisem nie wskazuje na ich id, a to omija `@@unique([recipeId, productId])` przy zamianie produktów między wierszami.
  - Wynik: skrypt `step2.mts` w scratchpadzie, 51/51 (przejścia, niezmienniki, produkt szkic / archiwalny / cudza miara, kcal na granicy 10%, zapis w bazie z zamianą produktów, konflikt statusu, sprzątanie); typecheck, lint, format czyste; web i admin 200.
- [x] 3. **Core:** `ListRecipesForAdmin` (status, grupa, nazwa; `hasArchivedProduct`, `ingredientCount`), `GetRecipeForm` (`recipeId` opcjonalne: przepis z makro na porcję, ostrzeżeniami kcal zamienników, `publicationIssues`, `can`; opcje: grupy oraz produkty opublikowane + już użyte z `selectable`), `CreateRecipe`, `UpdateRecipe`, `PublishRecipe` / `ArchiveRecipe` / `DeleteRecipe`; zod `recipe-input.ts` ze ścieżkami pól; web: `listRecipes` tylko opublikowane, `getRecipeDetails` → `NotFoundError` dla szkicu.
  - Nowe: `ValidationError` (błędy reguł domeny przypisane do pól, np. `ingredients.1.substitutes.0.productId`), obsłużony w adminowym `toFormError`. Tabela przepisów w adminie przeszła na `listRecipesForAdmin` (inaczej szkice by zniknęły). `AppSettingsDto` ma już `substituteKcalTolerancePercent`; **pole w formularzu ustawień i w `UpdateSettings` przenoszę do kroku 7** (razem z UI, bez stanu pośredniego, w którym pole jest wymagane, a formularz go nie wysyła).
  - Poprawka reguły z kroku 2: archiwalny / szkic produktu zostaje tylko **w swojej roli** (składnik, jeśli był składnikiem; zamiennik tego samego składnika), a nie „gdziekolwiek w przepisie”: skrypt wyłapał przeniesienie archiwalnego zamiennika do składników.
  - Wynik: skrypt `step3.mts` 37/37 (walidacja ze ścieżkami, reguły katalogu, pełny cykl statusów, web: szkic 404 / archiwalny tylko z adresu, sprzątanie), `step2.mts` 52/52; typecheck, lint, format czyste; web i admin 200.
- [x] 4. **Admin: lista przepisów** (`/`): kolumny Nazwa (link `/przepisy/<id>`, pod nią „⚠ Ma archiwalny produkt”), Status, Grupy, Czas, Składniki, Kalorie / Białko / Tłuszcze / Węglowodany na porcję (zamiast „B / T / W”, wg lekcji z 2026-11-27); filtry GET `?szukaj=&status=&grupa=` (zła grupa / status = brak filtra), „Dodaj przepis”, komunikat `?usunieto=1`.
  - Przy okazji: statusy (`status.ts`, `StatusBadge`) przeniesione z `features/products/` do wspólnego `features/status/` (`LifecycleStatus`); `WarningIcon` w `@sano/ui`; w nawigacji „Przepisy” zaznaczone też na `/przepisy/…`.
  - Wynik: Playwright `step4.mjs` 18/18 (statusy, ostrzeżenie tylko w jednym wierszu, filtry statusu / grupy / nazwy, złe parametry → 200 bez filtra, produkty po przeniesieniu helperów, konsola bez błędów), zrzut `recipes-list.png`; dane testowe usunięte. Linki do `/przepisy/nowy` i `/przepisy/<id>` dają 404 do kroku 5.
- [x] 5. **Admin: formularz, dane podstawowe** (`/przepisy/nowy`, `/przepisy/<id>`): nazwa, grupy (pola wyboru), czasy, bazowe porcje, kroki i wskazówki (`LineListEditor`: dodaj z fokusem, usuń, ↑/↓); błędy przy polach i wierszach; archiwalny tylko do odczytu; 404 dla złego id; tytuł karty = nazwa.
  - **Składniki w stanie formularza od początku:** zapis zastępuje je w całości, więc formularz zawsze wysyła pełną listę (ukryte pole `ingredients` z JSON; zły JSON → błąd pola, nie pusta lista). Na razie podgląd tylko do odczytu, edytor w kroku 6.
  - Wspólne: `BackLink` (`features/navigation/`), `ingredientLabel` (podgląd wiersza bez przeliczeń: gramy + nazwa miary).
  - Wynik: Playwright `step5.mjs` 25/25 (błędy pól, wartości zostają po błędzie, szkic z grupami / krokami / wskazówką, edycja opublikowanego: kolejność kroków i porcje zapisane, **składniki i zamiennik przetrwały zapis**, opublikowany bez kroków → komunikat i brak zapisu, archiwalny bez formularza, 404, konsola czysta); zrzuty `recipe-new-errors.png`, `recipe-edit.png`, `recipe-archived.png`; dane testowe usunięte.
- [x] 6. **Admin: formularz, składniki i zamienniki** (`IngredientsEditor`): blok na składnik (produkt / gramy / miara, ↑ ↓ Usuń, „Dodaj zamiennik”), zamienniki wcięte pod spodem z tymi samymi polami; lista produktów: opublikowane z kcal/100 g, archiwalny tylko w wierszu, który go już ma (oznaczony); miara tylko z miar produktu, zmiana produktu czyści miarę; nowy składnik z fokusem. Po zapisie: „Na porcję” (Kalorie / Białko / Tłuszcze / Węglowodany) i ostrzeżenie kcal zamiennika (znika po zmianie wiersza, bo nieaktualne).
  - **Poprawka przy okazji (też formularz produktu):** React 19 resetował formularz po akcji i `<select>` wracały wizualnie do wartości początkowych, choć stan miał nowe (po błędzie walidacji ekran ≠ to, co wyśle zapis). Wysyłka przez `submitWithoutReset` (`onSubmit` + `startTransition`), `action` zostaje dla wysłania przed hydratacją. Lekcja w `lessons.md`.
  - **Korekta użytkownika (2026-11-30): makro i ostrzeżenia kcal na żywo, nie po zapisie** (zmienia odpowiedź na pytanie 3). Domena: `nutritionPerServing(wiersze, porcje)` (ta sama reguła co `scaleRecipe`), `checkSubstituteKcal` przyjmuje wartości na 100 g zamiast produktu. Core: klienckie wejście `@sano/core/preview` (tekst z pól → liczby → domena); z `RecipeEditDto` znikają `nutritionPerServing` i `kcalCheck`, `RecipeFormDto` ma `substituteKcalTolerancePercent`. Admin: „Na porcję (bez zamienników)” w edytorze składników, też dla nowego przepisu; niepełne wiersze pomijane z informacją; zła liczba porcji → komunikat. Test `live.mjs` 14/14 (m.in. lista przepisów z serwera = podgląd z klienta: 227 kcal), `step6.mjs` 24/24, `step5.mjs` 25/25.
  - Wynik: Playwright `step6.mjs` 24/24 (dodawanie, miary produktu, zapis i odczyt, makro 196 kcal = 97 × 1,2 + 260 × 0,305, ostrzeżenie 70% przy progu 10% i jego zniknięcie, czyszczenie miary, kolejność z zamiennikiem, błędy wierszy, wartości list po błędzie, archiwalny zamiennik zostaje tylko w swoim wierszu, miara w formularzu produktu po błędzie); `step5.mjs` 25/25 po zmianach; web: szkic niewidoczny, po publikacji lista i strona z nowymi składnikami; zrzuty `recipe-ingredients.png`, `recipe-ingredients-errors.png`; dane testowe usunięte.
- [x] 7. **Admin: status przepisu i powiązania:** pod formularzem sekcja „Status” (`RecipeStatusActions`): Opublikuj… / Archiwizuj… / Usuń szkic… z potwierdzeniem w `<details>`, jedna akcja `changeRecipeStatusAction` z `op`; niepełny szkic pokazuje listę braków zamiast „Opublikuj”; usunięcie → `/?usunieto=1`. Potwierdzenia (`Confirm`, `OpButton`, `StatusMessage`) przeniesione z produktu do `features/status/status-controls.tsx`. Strona produktu: przepisy jako linki (TODO zamknięte). `/ustawienia`: „Próg ostrzeżenia o kaloriach zamiennika” (`UpdateSettings` wymaga obu progów), formularz przez `submitWithoutReset`.
  - Decyzja użytkownika (2026-11-30): **produkt może być jednocześnie składnikiem i zamiennikiem innego składnika tego samego przepisu, nie blokujemy.**
  - Wynik: Playwright `step7.mjs` 23/23 (braki zamiast publikacji, usunięcie szkicu, web: szkic niewidoczny → po publikacji na liście i pod adresem → po archiwizacji poza listą, ale pod adresem; archiwalny tylko do odczytu bez przycisków; próg: pusty i 200 → błędy pola, 60% zmienia ostrzeżenie na żywo, powrót do 10%; link produkt → przepis), `step7-products.mjs` (publikacja i usunięcie produktu po przeniesieniu potwierdzeń); zrzut `settings.png`; dane testowe usunięte, ustawienia 15% / 10%.
- [x] 8. **Dokumentacja i domknięcie:** architecture (cykl życia, reguły zapisu i katalogu, zapis agregatu, podgląd na żywo, progi), lint, typecheck, format, `next build` obu aplikacji z błędnym `DATABASE_URL` (Turbopack, `pnpm build`), `/review`.
  - **Review (2026-11-30), poprawione:**
    - B1: zmiana statusu (przepis **i produkt**) zapisuje sam status (`changeStatus(id, from, to)`), nie cały agregat, więc nie nadpisuje równoległej edycji.
    - R1: wersjonowanie zapisu przepisu po `updatedAt` (`Recipe.version`, ukryte pole `version`, `where updatedAt`), bez migracji; zapis ze starej karty → „zmienił się w międzyczasie”; klucz formularza = wersja.
    - R2 (decyzja użytkownika: blokujemy): publikacja wymaga samych opublikowanych produktów (`recipePublicationIssues` w domenie), braki „Wymień archiwalny produkt „X”” w sekcji Status; `publish()` przez `Recipe.create` (pełne reguły).
    - R3: brak pola `ingredients` → błąd, nie pusta lista. R4: krok / wskazówka ≤ 1000 znaków (domena, zod, `maxLength`). R5: błędy list zamienników i wiersza widoczne, przyciski „Dodaj” znikają po limicie (limity z core). R6: `useRowErrors` chowa błędy wierszy po przesunięciu / usunięciu.
    - R7 (decyzja użytkownika: opcja A, reguła zostaje): komunikat „Składnik się zmienił, a zamiennik „X” jest zarchiwizowany: wybierz inny zamiennik”.
    - Drobne: komentarze, szkielety z `role="status"`, `LISTED_RECIPE_STATUS` w domenie, usunięte nieużywane pola DTO (`AmountDto.nutrition`, `difference`, `imageUrl` w edycji) i eksporty, `aria-live` tylko na wartościach makro, ostrzeżenie kcal z `role="status"`, „Ma archiwalny produkt” poza `th`, archiwizacja ostrzega o niezapisanych zmianach.
  - Wynik: `review-fixes.mts` 17/17, `review-ui.mjs` 12/12 (dwie karty, brak pola, R6, limity, R2, tabela), regresja: `step5` 25/25, `step6` 24/24, `live` 14/14, `step7` 23/23; lint, typecheck, format czyste.

## Pliki

- baza: `schema.prisma`, migracja `*_recipe_status`, `seed.ts`
- domena: `recipes/{recipe.ts,recipe-repository.ts,substitute-kcal.ts}`, `settings/app-settings.ts`, `index.ts`
- core: `application/recipes/{admin-recipes.ts,recipe-input.ts,save-recipe.ts,change-recipe-status.ts,dto.ts,list-recipes.ts,get-recipe-details.ts}`, `application/settings/*`, `infrastructure/prisma/{prisma-recipe-repository.ts,mappers.ts}`, `container.ts`, `index.ts`
- admin: `src/app/{page.tsx,przepisy/nowy/page.tsx,przepisy/[id]/page.tsx}`, `src/features/recipes/*` (lista, formularz, edytor składników, akcje, status), `src/features/products/product-details.tsx`, `src/features/settings/*`
- web: bez zmian w UI (filtr statusu w use case'ach)
- docs: `docs/architecture.md`, `tasks/todo.md`

## Ryzyka

- **Największy formularz w projekcie** (zagnieżdżone listy: składniki → zamienniki). Dzielę go na kroki 5 i 6; stan formularza w kliencie, ścieżki błędów z zod do konkretnego wiersza.
- **Zapis agregatu po id:** składniki i zamienniki aktualizowane po id (jak miary produktu), żeby nie gubić powiązań; `@@unique([recipeId, productId])` przy zamianie produktów między wierszami da ten sam problem co B1 przy miarach (zmiana produktu w wierszu = nowy składnik z nowym id).
- **Edycja opublikowanego przepisu** (pytanie 1) zmienia makro w planach dni użytkowników, które go zawierają (planów jeszcze nie ma, ale będą).
- **Lista wyboru produktów** przy setkach produktów będzie niewygodna; na MVP natywny `<select>` (po nazwie), wyszukiwarka później.
- **Web pokazuje tylko opublikowane:** ekran przepisu dla szkicu musi dawać 404 (nie wyciek szkiców pod zgadniętym adresem).

## Weryfikacja

- [ ] lint, typecheck, format; `next build` admina i web bez bazy
- [x] migracja: istniejące przepisy `PUBLISHED`, web bez zmian
- [x] skrypty domeny i use case'ów (scratchpad)
- [x] Playwright: pełny przepływ w adminie (szkic → składniki i zamienniki → publikacja → archiwizacja / usunięcie szkicu), web widzi tylko opublikowane, ostrzeżenie zamiennika i zmiana progu, link z produktu
- [ ] zrzuty 1280 px: lista, formularz, formularz z błędami

## Pytania (odpowiedź 2026-11-30: wszystkie propozycje przyjęte)

1. **Edycja opublikowanego przepisu:** czy opublikowany przepis można edytować (poprawka gramatury, kroków)? Proponuję **tak** (inaczej niż produkt: przepis nie jest „budulcem” innych danych, a poprawki w treści są częste). Archiwalny tylko do odczytu, jak produkt.
2. **Archiwalny przepis w web:** niewidoczny na liście i w „Zmień przepis”. Ekran przepisu pod bezpośrednim adresem: proponuję **dostępny** (stare plany dni będą do niego linkować), szkic zawsze 404. Zgoda?
3. **Makro w formularzu:** proponuję **po zapisie** (liczone na serwerze, jak ostrzeżenie kcal produktu). Na żywo w trakcie wpisywania wymagałoby domeny w kliencie admina.
4. **Wymagania przy publikacji:** szkic może być niepełny; publikacja wymaga co najmniej jednego składnika i jednego kroku. OK?
5. **Prosty format kroków** (z architecture.md): na MVP zwykły tekst w kroku (bez pogrubień i list). OK?

---

# Zakończone: CRUD grup przepisów (2026-11-30)

- Grupy to **etykiety**: przepis ma co najmniej jedną i może mieć kilka (`RecipeGroupMember`); bez kolejności (po nazwie, liczby rosnąco). Wersja 1 (kolejność ↑/↓, jedna grupa) cofnięta po decyzji użytkownika; obie migracje zostają w historii.
- `/grupy` na wspólnym `DictionaryEditor` (też `/miary`), kosz jako ikona (`TrashIcon`), usunięcie używanej grupy z potwierdzeniem; blokada, gdy przepis zostałby bez grupy (atomowo w transakcji).
- Web: przepis w sekcji każdej swojej grupy (lista tymczasowa do planu dnia), grupy po przecinku na ekranie przepisu.
- Review: B1–B3, R1–R3, R6, S1–S6 poprawione; R4 (unikalność nazwy bez rozróżniania wielkości liter w bazie) dług; R5 migracje zostają.

# Zakończone: CRUD produktów w adminie + słownik miar + ustawienia (2026-11-30)

Szczegóły modelu: docs/architecture.md (Product, MeasureUnit, AppSettings). Wzorzec formularzy i Server Actions: docs/conventions.md.

## Decyzje

- **Status produktu tylko do przodu:** szkic → opublikowany → archiwalny (2026-11-27). Edytować i usuwać można tylko szkic. Opublikowany jest zamrożony: poprawka to nowy produkt i archiwizacja starego. Archiwalny jest tylko do odczytu i nie da się go przywrócić, ale zostaje w istniejących przepisach.
- **Przepisy też dostaną status** (w CRUD przepisów).
- **Słownik miar** (2026-11-30): w słowniku sama nazwa, waga przy produkcie, strona `/miary` bez statusów.
- **Kontrola kcal:** ostrzeżenie (4/9/4) z progiem w ustawieniach (domyślnie 15%). Różnice poniżej 10 kcal pomijamy.
- **Ustawienia** jako klucz–wartość (`AppSetting`), wartości domyślne w domenie.
- **Adresy:** `/produkty`, `/produkty/nowy`, `/produkty/<id>`, `/miary`, `/ustawienia`.

## Kroki (wszystkie zrobione)

- [x] 1. Migracja `product_status_and_settings`: istniejące produkty `PUBLISHED`, tabela `AppSetting`.
- [x] 2. Domena: statusy, niezmienniki, `checkKcalConsistency`, `AppSettings`; repozytoria Prisma.
- [x] 3. Core: use case'y produktów i ustawień, `ConflictError`, liczby z przecinkiem w zod.
- [x] 4. Admin: nawigacja, lista z filtrem statusu i wyszukiwarką; sortowanie nazw po polsku (kolacja bazy `en_US.utf8`).
- [x] 5. Formularz produktu (`useActionState`, błędy przy polach, ostrzeżenie kcal, widok tylko do odczytu).
- [x] 5a. Słownik miar: migracja `measure_units` napisana ręcznie (id miar i powiązania w przepisach bez zmian), `/miary`, lista wyboru w formularzu, `formatCount`.
- [x] 6. Przyciski statusu z potwierdzeniem w `<details>` (jedna akcja z polem `op`), wariant `danger`.
- [x] 7. `/ustawienia` z progiem kcal.
- [x] 8. Dokumentacja, build obu aplikacji bez bazy, `/review`.

## Weryfikacja

- [x] lint, typecheck, format; `next build` admina i web z błędnym `DATABASE_URL`
- [x] migracje na bazie deweloperskiej (statusy, te same id 14 miar, 12 powiązań w przepisach)
- [x] skrypty domeny i use case'ów (scratchpad), Playwright: lista, formularz, słownik, statusy, ustawienia, przepis w web
- [x] zrzuty 1280 px i 390 px

## Review (2026-11-30)

Poprawione:

- B1: zmiana miary w wierszu to nowa miara z nowym id (zamiana miar między wierszami nie łamie unikalności w trakcie zapisu);
- R1: `error.tsx` i `not-found.tsx` w adminie;
- R2: zapis i usunięcie produktu tylko przy niezmienionym statusie w bazie (inaczej „odśwież stronę”);
- R3: niezmiennik na powtórzone id miary;
- R4: wyścigi przy usuwaniu → czytelne błędy zamiast 500;
- R5: `Product.restore` do odczytu z bazy (pełne reguły tylko przy zapisie);
- R6: migracja `measure_units` łączy nazwy miar bez rozróżniania wielkości liter i z przycięciem (poprawiona przed wdrożeniem poza dev, lokalna baza postawiona od nowa przez `migrate reset`);
- R7–R10: pusta wartość ustawienia, odczyt słownika tylko dla szkicu, martwe liczniki miar, seed czyści ustawienia;
- S1–S8: `formatPercent`, `canBePublished` / `canBeArchived`, wyjątek application → presentation opisany, „poniżej 10 kcal” zgodne z kodem, błąd powtórzonej miary przy wierszu, szkielety z `role="status"`, komunikat po zmianie nazwy miary, wyjątek 36 px dla admina w konwencjach.

Pominięte: S9 (drobne: sortowanie w miejscu, nazwy w tytułach kart, UUID wielkimi literami).

---

## Zakończone: wspólny theme (ADR 003)

- [x] `packages/ui`: `theme.css` (tylko jasny, paleta zeszytu z kontrastem AA), fonty (Bricolage Grotesque, Atkinson Hyperlegible Next)
- [x] Komponenty: `NotebookHeader`, `MarginList`, `Button`/`buttonStyles`, `SkipLink`
- [x] Web i admin na theme (lista bez kart, gęsta tabela w adminie), wspólny 3-linijkowy `globals.css`
- [x] Przegląd `web-design-guidelines`: 18 poprawek (aria-labelledby, hover, skip link, theme-color, formatery Intl + twarde spacje)
- [x] Dokumentacja: ADR 003, sekcja UI w `docs/conventions.md`, `packages/ui/CLAUDE.md`
- [x] Hydration mismatch od rozszerzenia przeglądarki: `suppressHydrationWarning` tylko na `<html>`

---

# Zakończone: szczegóły przepisu w web (2026-11-27)

Status: **zakończone** (decyzje 2026-11-27: porcje w URL przeliczane na serwerze, adresy po polsku, pogrubienia w krokach później). Komponenty brać z `@sano/ui` (`NotebookHeader`, `MarginList` dla kroków, `buttonStyles` dla licznika porcji), liczby z `@sano/core/format` (`formatServings` do dodania).

## Cel

Ekran przepisu w `apps/web` pod adresem `/przepisy/[id]`, na który prowadzą karty z listy. Ekran pokazuje:

- nagłówek z nazwą, grupą, czasem przygotowania i czasem łącznym;
- makro na jedną porcję (kcal, B, T, W);
- licznik porcji „− N +”, który przelicza składniki, ich miary domowe i zamienniki;
- listę składników w formacie „2 x sztuka (320 g)” z makro na 100 g; zamienniki są w rozwijanym podglądzie, bez wyboru;
- kroki „Jak to zrobić?” i wskazówki.

Bez planu dnia, ulubionych, ocen i notatek (osobne zadania). Mobile-first.

## Decyzja: jak działa licznik porcji

Proponuję, żeby liczba porcji była w URL (`/przepisy/<id>?porcje=4`), a przycisk +/− był zwykłym linkiem. Serwer przelicza przepis przez istniejący use case `GetRecipeDetails`.

- Zalety: zero logiki przeliczeń w przeglądarce (zgodnie z zasadą „przeliczenia tylko w domenie”), działa bez JS, adres można udostępnić.
- Koszt: każde kliknięcie to zapytanie do serwera (w sieci lokalnej to ułamek sekundy). Linki z `replace` i `scroll={false}`, żeby nie zaśmiecać historii i nie skakać na górę strony.
- Alternatywa: stan w przeglądarce i przeliczanie po stronie klienta. Szybsze, ale wymaga przeniesienia logiki domeny do bundla klienta, więc odrzucam.

## Plan

- [x] 1. **Core:** formater `formatServings(n)` z polską odmianą (1 porcja, 2–4 porcje, 5+ porcji, 12–14 porcji) w `@sano/core/format`. Weryfikacja skryptem na liczbach 1–25.
- [x] 2. **Web, trasa:** `src/app/przepisy/[id]/page.tsx` według wzorca z dokumentacji Next 16: `params` i `searchParams` jako Promise, odczytywane w `<Suspense>`. Do tego `not-found.tsx` dla trasy.
- [x] 3. **Web, ładowanie danych:** funkcja `loadRecipe(id, porcje)`, która woła `getCore().getRecipeDetails` i zamienia `NotFoundError` oraz niepoprawne id na `notFound()`. Niepoprawne `?porcje` (np. `abc`, `0`, `99`) jest ignorowane i wtedy obowiązuje bazowa liczba porcji.
- [x] 4. **Web, komponenty** w `src/features/recipes/` (Server Components, bez `"use client"`):
  - `RecipeFacts` (nazwa i grupa są w `NotebookHeader`): czasy, makro na porcję; zdjęcie dopiero z uploadem w adminie (bez placeholdera);
  - `ServingsStepper`: linki −/+, zablokowane na granicach 1 i 20;
  - `IngredientList`: składnik, ilość i makro na 100 g; zamienniki w `<details>` (natywne rozwijanie, bez JS);
  - `RecipeSteps`: lista numerowana kroków oraz wskazówki.
- [x] 5. **Web, lista:** karty na stronie głównej linkują do `/przepisy/<id>`.
- [x] 6. **Weryfikacja:** typecheck, lint, `next build` (bez bazy), ręczne sprawdzenie przez curl i w przeglądarce (lista do szczegółów, +/−, 404).

## Pliki

- nowe: `apps/web/src/app/przepisy/[id]/page.tsx`, `apps/web/src/app/przepisy/[id]/not-found.tsx`, `apps/web/src/features/recipes/{load-recipe.ts,recipe-details.tsx,recipe-facts.tsx,servings-stepper.tsx,ingredient-list.tsx,recipe-steps.tsx}`
- zmiany: `apps/web/src/features/recipes/recipe-list.tsx` (link), `packages/core/src/presentation/format.ts` (`formatServings`)
- bez zmian: domena, baza, use case `GetRecipeDetails` (już zwraca wszystko, czego potrzeba)

## Ryzyka

- **Cache Components:** `params` i `searchParams` to dane czasu żądania. Muszą być odczytywane w `<Suspense>`, inaczej build zgłosi blokującą trasę. Trzymam się wzorca z dokumentacji (`params.then(...)` w Suspense).
- **`notFound()` w Suspense:** musi być wywołane w ścieżce renderowania (w komponencie, który robi `await`), a nie w niezłapanej obietnicy. Przy Cache Components powłoka startuje z HTTP 200 (docs: loading.md#status-codes), więc 404 nie dostaniemy: Next renderuje `not-found.tsx` + `noindex`. Za VPN to akceptowalne. Sprawdzamy, że widać stronę not-found, a nie błąd.
- **Zaokrąglanie miar:** `formatMeasure` zaokrągla do 0,5, więc np. 1,33 sztuki pokaże się jako „1,5 x sztuka (213 g)”. Gramy są zawsze dokładne. Do oceny na żywo.

## Weryfikacja

- [x] `pnpm typecheck` i `pnpm lint` czyste; `next build` z błędnym `DATABASE_URL` przechodzi
- [x] `/przepisy/<id>` zwraca 200; dla 1 i 4 porcji gramy przeliczone poprawnie (porównanie z wynikiem use case'a z kroku 4 scaffoldu)
- [x] zamienniki widoczne po rozwinięciu i przeliczone na porcje, makro na porcję się nie zmienia
- [x] `?porcje=abc|0|99` → bazowa liczba porcji, bez błędu; nieistniejące lub niepoprawne id → strona not-found (HTTP 200 + noindex, patrz Ryzyka)
- [x] przejście z listy na szczegóły działa

Przegląd `reviewer` (2026-11-27): brak błędów. Poprawione: R2 (`role="link"` na wyłączonym przycisku), R4 (`notFound()` tylko przy błędzie `recipeId`), R5 (`generateMetadata` + React `cache`, tytuł „%s · Sano”), S1 (`size: "icon"` w `buttonStyles`), S2 (licznik czytany raz, `<output>` bez `aria-live`), S3 (link powrotu 44 px), S4 (klucz wskazówek), S5 (bez pustej sekcji kroków), S6 (docstring). R1 (szkielet przy −/+) niepotwierdzone w Playwright: dev na `localhost` i build produkcyjny trzymają stary widok, scroll, fokus i otwarte `<details>`. Odłożone: S7 (id sekcji) i S8 (nazwa `Amount`) przy planie dnia; R3: decyzja (b), UI bez zmian, zamienniki porównujemy na 100 g; poprawiony `docs/architecture.md`.

## Pytania

1. Liczba porcji w URL, przeliczana na serwerze (moja rekomendacja), czy stan w przeglądarce?
2. Adres po polsku (`/przepisy/<id>?porcje=4`) czy po angielsku (`/recipes/<id>?servings=4`)? Rekomenduję polski, bo UI jest po polsku.
3. Kroki przepisu: na Twoim zrzucie mają pogrubienia (np. **200°C**). Na razie zostawiam zwykły tekst. Czy w przyszłości dodać prosty markdown (tylko `**pogrubienie**`) w krokach i wskazówkach? To osobne zadanie, bo dotyczy też admina.

---

Ostatnie zakończone: **scaffold monorepo** (2026-11-26), szczegóły niżej.

## Zakończone: scaffold monorepo

- [x] Decyzje: pnpm, Prisma, Tailwind, DDD, bez testów w MVP (ADR 001)
- [x] Root: pnpm workspace, `tsconfig.base.json`, prettier, `.env.example`, porty 7410/7411/7432
- [x] `packages/domain`: shared kernel, konteksty catalog / recipes / meal-planning, `scaleRecipe`
- [x] `packages/db`: schemat Prisma 7, migracje `init` i `substitutes_preview_only`, seed (3 własne przepisy)
- [x] `packages/core`: `ListRecipes`, `GetRecipeDetails`, `ListRecipeGroups`, repozytoria Prisma, formatery
- [x] `apps/web`: lista przepisów (7410)
- [x] `apps/admin`: tabela przepisów (7411), ta sama baza co web
- [x] Docker Compose: postgres, migrate, web, admin (wspólny Dockerfile)
- [x] Hook prettiera, komendy i zasady w CLAUDE.md

Weryfikacja: lint i typecheck czyste, `next build` bez dostępu do bazy, `docker compose up` stawia całość i obie aplikacje pokazują przepisy z bazy.

## Kolejne zadania (propozycja kolejności)

- [x] Web: szczegóły przepisu (porcje +/-, składniki z miarami, zamienniki w podglądzie, kroki, wskazówki)
- [ ] Web: plan dnia jako **ekran startowy** (lista przepisów przenosi się pod osobny adres). Zakres: pasek tygodnia, cel kcal dnia z podsumowaniem, posiłki z porą (godzina / przedział / dowolna), wybór i „Zamień” przepisu, porcje, stany Zjedzony / Pomiń. Referencja: `docs/reference/screens/08-day-plan.png`. Do tego **menu w web** (decyzja 2026-11-30): dolny pasek zakładek, bo dziś web ma tylko link „← Przepisy” na ekranie przepisu. **Przepływ (2026-11-30):** web nie ma ogólnej listy przepisów; ekran główny to menu dnia **danego użytkownika** z podziałem na posiłki; każdy posiłek ma (konfigurowalne per użytkownik) grupę przepisów, a „Zmień przepis” pokazuje przepisy z tej grupy (`listRecipes({ groupId })`). Wymaga pojęcia użytkownika w web (dziś brak) — do ustalenia przy planowaniu
- [ ] Po MVP: lint dla `packages/core` i `packages/domain` z regułami kierunku zależności (`application/**` nie importuje `infrastructure/`, `composition/`, `@sano/db`; domena nie importuje core ani db), zgodnie z zasadą „krytyczne reguły → lint” (review refaktoru core, D6, 2026-12-01)
- [ ] Po MVP: lista zakupów z planu (suma składników z wybranych dni, przeliczona na porcje)
- [x] Admin: CRUD produktów (makro na 100 g, miary domowe ze słownika, cykl życia, ustawienia) — 2026-11-30
- [x] Admin: CRUD grup przepisów (etykiety, wiele na przepis) — 2026-11-30
- [ ] Admin: CRUD przepisów (składniki, zamienniki, kroki, wskazówki, zdjęcie). Ustalone przy CRUD produktów:
  - przepis też ma status szkic / opublikowany / archiwalny, a web pokazuje tylko opublikowane (zmiana schematu, wcześniejsze przepisy → opublikowane, jak przy produktach);
  - jako składnik i zamiennik można wybrać tylko opublikowany produkt (`Product.isAvailableForNewRecipes()`), także przy edycji istniejącego przepisu;
  - przepis z archiwalnym produktem oznaczony na liście w adminie (podpowiedź: dodaj zamiennik), a na stronie produktu link do edycji przepisu (TODO w `product-details.tsx`);
  - miara składnika wybierana z miar danego produktu (`HouseholdMeasure`);
  - grupy przepisu: wybór wielu z `/grupy`, co najmniej jedna (`Recipe.groupIds`, ustalone w CRUD grup 2026-11-30).
- [ ] Admin: operacja masowa „podmień archiwalny produkt na wybrany z listy” we wszystkich przepisach (decyzja 2026-11-30; po CRUD przepisów)
- [ ] Zdjęcie potrawy (2026-11-27): upload w adminie, wyświetlanie na ekranie przepisu (nad faktami) i miniatura na liście. Schemat ma już `Recipe.imageUrl`. Do ustalenia: wolumen współdzielony vs MinIO (docs/architecture.md#integracje-zewnętrzne), serwowanie przez Route Handler, `next/image` z rozmiarami pod telefon. Seed bez zdjęć, więc UI musi działać też bez nich.
- [x] Admin: ustawienia aplikacji w bazie + ekran „Ustawienia” (zrobione w CRUD produktów: próg kcal produktów). Próg kcal zamienników (domyślnie 10%) dojdzie jako kolejny klucz w `AppSettingsValues` razem z ostrzeżeniem zamiennika.
- [ ] Admin: ostrzeżenie w formularzu zamiennika, gdy kcal odbiega od oryginału o więcej niż próg z ustawień (reguła w `packages/domain`, próg jako parametr)
- [ ] PWA (Serwist) + reverse proxy z HTTPS w VPN (ADR 002)
- [ ] Tryb offline dla zapisanego tygodnia + synchronizacja z bazą (2026-11-27). Zależy od PWA i planu dnia. Zakres do ustalenia przy planowaniu:
  - co trafia do pamięci urządzenia: plan tygodnia, przepisy z tego planu, produkty z makro (IndexedDB);
  - co można zmieniać offline (np. Zjedzony / Pomiń, porcje, wybór przepisu) i jak to kolejkować do wysłania po powrocie sieci;
  - konflikty, gdy ten sam dzień zmieniono na dwóch urządzeniach (np. ostatni zapis wygrywa, znacznik `updatedAt`);
  - konsekwencja: przeliczanie porcji offline wymaga `@sano/domain` w bundlu klienta. Domena jest czysta, więc to możliwe, ale zmienia decyzję „porcje w URL, liczone na serwerze” ze szczegółów przepisu. Potrzebny ADR.

## Dług techniczny

- [ ] Obraz `migrate` ~2 GB: odchudzić (np. `pnpm deploy` tylko `@sano/db`)
- [x] Sprawdzić migracje na pustej bazie: `prisma migrate reset` 2026-11-30, wszystkie 4 migracje i seed przechodzą
- [ ] `next.config.ts` zduplikowany w web i admin: wydzielić przy trzeciej kopii (`globals.css` już wspólny przez `@sano/ui`)
