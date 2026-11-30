# Bieżące zadanie: CRUD produktów w adminie + ustawienia

Status: **plan do akceptacji, wersja 3** (2026-11-27). Ostatnie zakończone: szczegóły przepisu w web.

## Cel

W `apps/admin` admin przegląda, dodaje i edytuje produkty (składniki bazowe): nazwę, makro na 100 g i miary domowe (np. „sztuka = 55 g”). Produkt ma **cykl życia** i nie jest usuwany, gdy raz trafił do użytku. Próg ostrzeżenia kcal jest od razu w ustawieniach aplikacji, więc to zadanie wprowadza też `AppSettings` i ekran „Ustawienia”. To pierwszy formularz w projekcie, więc ustala wzorzec Server Actions dla grup, przepisów i ustawień.

## Decyzje (2026-11-27)

- **Status produktu:** `szkic` → `opublikowany` → `archiwalny`. Bez powrotów: archiwalny zostaje archiwalnym, publikacji nie da się cofnąć.
  - Szkic: widoczny tylko w adminie, edytowalny, nie można go użyć w przepisie (ani jako składnika, ani jako zamiennika). Tylko szkic można **usunąć**.
  - Opublikowany: dostępny dla nowych przepisów i zamienników. Edycja: patrz pytanie 1.
  - Archiwalny: tylko do odczytu, bez przycisku „Przywróć”. Niedostępny dla nowych przepisów, ale istniejące przepisy nadal go pokazują (web bez zmian). Przy archiwizacji admin widzi listę przepisów z tym produktem i podpowiedź, żeby dodać w nich zamiennik.
  - Na przyszłość (osobne zadanie): operacja masowa „podmień archiwalny produkt na wybrany z listy” we wszystkich przepisach.
- **Przepisy też mają status** szkic / opublikowany / archiwalny, a web pokazuje tylko opublikowane. Robione w zadaniu CRUD przepisów, nie tutaj.
- **Miarę** używaną w przepisach można usunąć (o ile produkt jest edytowalny). Przepisy pokażą wtedy same gramy; formularz ostrzega „miara używana w N przepisach”.
- **Kontrola kcal:** ostrzeżenie (nie blokada), gdy kcal odbiegają od wyliczonych z makro (4 kcal/g białka i węglowodanów, 9 kcal/g tłuszczu) o więcej niż próg. Próg od razu w ustawieniach (domyślnie 15%).
- **Adresy:** `/produkty`, `/produkty/nowy`, `/produkty/<id>`, `/ustawienia`.

## Plan

- [x] 1. **Baza (zmiana schematu, zaakceptowana 2026-11-27):**
  - enum `ProductStatus { DRAFT, PUBLISHED, ARCHIVED }` i pole `Product.status` z domyślnym `DRAFT`. Migracja ustawia istniejącym produktom `PUBLISHED` (są już w przepisach). Seed tworzy produkty jako `PUBLISHED`;
  - tabela `AppSetting { key String @id, value String, updatedAt }` (klucz–wartość). Wartości domyślne w kodzie (docs/architecture.md: „każde ustawienie ma wartość domyślną w kodzie”), więc pusta tabela = same domyślne, a dodanie ustawienia nie wymaga migracji;
  - jedna migracja `product_status_and_settings`.
  - Weryfikacja: `pnpm db:migrate`, `db:generate`, `db:seed`; web nadal pokazuje przepisy; `select status, count(*)`.
- [x] 2. **Domena** (+ implementacje portów w core, bo bez nich typecheck nie przechodzi: `PrismaProductRepository`, `PrismaSettingsRepository`; weryfikacja skryptem 57/57):
  - `catalog/`: `Product.status` i przejścia `publish()`, `archive()`, `canBeDeleted()` (tylko szkic), `isEditable()`, `isAvailableForNewRecipes()` (tylko opublikowany). Niedozwolone przejście lub edycja → `DomainError`;
  - niezmienniki: nazwa 1–100 znaków; kcal ≤ 900, każde makro ≤ 100 g, suma makro ≤ 100 g; miary z niepustą, unikalną nazwą i wagą > 0;
  - `checkKcalConsistency(nutrition, tolerance)`: kcal wyliczone z makro i odchylenie, próg jako parametr;
  - port `ProductRepository`: `list({ query, status })`, `findById`, `findByName` (bez rozróżniania wielkości liter), `save`, `delete`, `usages(id)` (przepisy ze składnikiem lub zamiennikiem) i `measureUsages(id)`;
  - `settings/`: `AppSettings` z polem `productKcalTolerance` (0–100%, domyślnie 15%), walidacja zakresu, port `SettingsRepository` (`get`, `save`).
  - Weryfikacja: skrypt na przykładach (dozwolone i niedozwolone przejścia, edycja opublikowanego/archiwalnego, granice makro, kcal 4/9/4, próg poza zakresem).
- [x] 3. **Core** (weryfikacja skryptem 35/35; odczyt kcal i dozwolone operacje w `ProductDetailsDto.kcalCheck` / `can`, więc tworzenie i edycja nie zwracają ostrzeżeń, a strona produktu liczy je przy każdym odczycie):
  - `application/catalog/`: `ListProducts`, `GetProduct` (z użyciem w przepisach i ostrzeżeniem kcal wg progu z ustawień), `CreateProduct` (zawsze szkic), `UpdateProduct`, `PublishProduct`, `ArchiveProduct`, `DeleteProduct`; zod na wejściu (liczby z przecinkiem „2,5”), DTO na wyjściu;
  - `application/settings/`: `GetSettings`, `UpdateSettings`;
  - `ConflictError` (nazwa zajęta) w `application/errors.ts`;
  - `PrismaProductRepository.save` w transakcji, miary aktualizowane **po id**, żeby przepisy nie straciły powiązania; `PrismaSettingsRepository` (brak klucza → domyślna z domeny);
  - rejestracja w `container.ts`, typy w `index.ts`.
  - Weryfikacja: skrypt na bazie deweloperskiej z pełnym cyklem: utwórz szkic → edytuj (id miar zachowane) → opublikuj → usunięcie odrzucone → archiwizuj (zwraca przepisy) → edycja archiwalnego odrzucona; duplikat nazwy → `ConflictError`; usunięcie nowego szkicu działa; zmiana progu w ustawieniach zmienia ostrzeżenie. Sprzątanie po sobie.
- [x] 4. **Admin, nawigacja i lista** (link „Ustawienia” dojdzie w kroku 7; przy okazji sortowanie nazw po polsku w repozytoriach, bo kolacja bazy `en_US.utf8` dawała „Płatki” za „Pomidorem”, i `formatMacroPrecise` z 0,1 g): pasek „Przepisy” / „Produkty” / „Ustawienia” w layoucie. `/produkty`: tabela (nazwa, status, kcal, białko, tłuszcze, węglowodany, miary, liczba przepisów), filtr statusu i wyszukiwarka jako formularz GET (`?status=`, `?szukaj=`), przycisk „Dodaj produkt”.
  - Weryfikacja: curl + zrzut 1280 px.
- [x] 5. **Admin, formularz produktu** (Playwright 26/26. Bez ostrzeżenia „miara używana w N przepisach”: edytować można tylko szkic, a szkic nie trafia do przepisów, więc licznik zawsze jest 0. Przy okazji nawigacja w `<Suspense>`, bo `usePathname()` blokował prerender `/produkty/[id]`): `/produkty/nowy` i `/produkty/[id]`. Komponent kliencki z `useActionState`: pola makro, lista miar (dodawanie i usuwanie wierszy), błędy przy polach, ostrzeżenie kcal (po zapisie, z serwera), ostrzeżenie przy usuwaniu używanej miary. Produkt nieedytowalny jako widok tylko do odczytu. Server Actions w `features/products/actions.ts` zwracają `{ ok: true, warnings? } | { ok: false, error, fieldErrors }`.
  - Weryfikacja: Playwright na `localhost`: dodanie szkicu, błędy walidacji (pusta nazwa, makro > 100 g, zajęta nazwa), ostrzeżenie kcal, edycja miary, a potem przepis w web nadal pokazuje „2 x sztuka (110 g)”.
- [x] 5a. **Słownik miar** (zrobione 2026-11-30: migracja `measure_units` napisana ręcznie, id 14 miar i 12 powiązań w przepisach bez zmian; skrypty 60/60 i 48/48, Playwright 12/12 + formularz produktu 26/26; przy okazji `formatCount` z polską odmianą liczebników w `@sano/core/format`; dokumentacja modelu w kroku 8) (decyzja 2026-11-30: nazwy miar ze słownika zamiast wolnego tekstu; w słowniku sama nazwa, waga dalej przy produkcie; prosta strona `/miary` bez statusów; robione przed krokiem 6):
  - **baza (zmiana schematu, do akceptacji):** nowy model `MeasureUnit { id, name @unique }`. `HouseholdMeasure.name` → `unitId` (FK do `MeasureUnit`, `onDelete: Restrict`), unikalność `@@unique([productId, unitId])`. Migracja ręcznie dopisana (create-only), żeby nie zgubić danych: wstawia do słownika różne nazwy z istniejących miar, uzupełnia `unitId` po nazwie, dopiero potem usuwa kolumnę `name`. Id miar produktu bez zmian, więc przepisy zachowują powiązania. Seed tworzy słownik;
  - **domena:** `MeasureUnit` (nazwa 1–50 znaków, przycięta) i port `MeasureUnitRepository`; `HouseholdMeasure` dostaje `unitId` (nazwa zostaje do wyświetlania, czytana ze słownika); w produkcie unikalność miar po `unitId`;
  - **core:** `ListMeasureUnits` (z liczbą produktów), `CreateMeasureUnit`, `RenameMeasureUnit` (zmiana nazwy widoczna od razu we wszystkich produktach i przepisach), `DeleteMeasureUnit` (tylko nieużywana, inaczej błąd z liczbą produktów); nazwa zajęta bez rozróżniania wielkości liter → `ConflictError`; wejście produktu: miary jako `{ id?, unitId, grams }`;
  - **admin:** strona `/miary` (lista z liczbą produktów, dodawanie, zmiana nazwy, usuwanie nieużywanej), link „Miary” w nawigacji; w formularzu produktu lista wyboru zamiast pola tekstowego, z linkiem do `/miary`, gdy brakuje miary;
  - weryfikacja: migracja na bazie deweloperskiej (te same id miar, przepisy w web nadal „2 x sztuka (110 g)”), skrypt use case'ów, Playwright: dodanie miary w słowniku, wybór w produkcie, zmiana nazwy widoczna w web, usunięcie używanej odrzucone.
- [x] 6. **Admin, zmiana statusu** (Playwright 14/14; jedna Server Action z polem `op`, żeby komunikat był zawsze z ostatniej operacji; wariant przycisku `danger` w `@sano/ui`; sekcja Status pod formularzem, bo szkic najpierw się zapisuje): przyciski zależne od statusu: „Opublikuj” i „Usuń” (szkic, usunięcie z potwierdzeniem w `<details>`), „Archiwizuj” (opublikowany; potwierdzenie z listą przepisów, które go używają, i podpowiedzią o zamienniku). Archiwalny bez przycisków.
  - Weryfikacja: Playwright: szkic → publikacja → archiwizacja, usunięcie szkicu; use case odrzuca usunięcie opublikowanego także wywołany bezpośrednio.
- [x] 7. **Admin, ustawienia** (Playwright 11/11; link „ustawieniach” w ostrzeżeniu kcal produktu; `TextField` dostał `hint` i `inputClassName`; minimalna różnica 10 kcal w podpowiedzi brana ze stałej domeny): `/ustawienia` z formularzem (próg kcal produktów w %), ten sam wzorzec Server Action co produkty.
  - Weryfikacja: Playwright: zmiana progu, błąd poza zakresem, ostrzeżenie w produkcie pojawia się lub znika po zmianie progu.
- [ ] 8. **Dokumentacja i domknięcie:** model `Product` ze statusem i `AppSettings` w `docs/architecture.md`; wzorzec Server Actions w `docs/conventions.md` (dwa „TODO: potwierdzić przy pierwszym formularzu”); w „Kolejnych zadaniach”: status przepisów w CRUD przepisów, wybór produktu tylko z opublikowanych, oznaczenie przepisów z archiwalnym produktem, operacja masowa podmiany archiwalnego produktu, próg zamienników jako kolejne ustawienie; lint, typecheck, `next build` admina bez bazy, `/review`.

## Pliki

- baza: `packages/db/prisma/schema.prisma`, nowa migracja `*_product_status_and_settings`, `prisma/seed.ts`
- domena: `packages/domain/src/catalog/{product.ts,product-repository.ts,kcal-consistency.ts}`, `packages/domain/src/settings/{app-settings.ts,settings-repository.ts}`, `index.ts`
- core: `application/catalog/{dto.ts,product-input.ts,list-products.ts,get-product.ts,create-product.ts,update-product.ts,change-product-status.ts,delete-product.ts}`, `application/settings/{get-settings.ts,update-settings.ts}`, `application/errors.ts`, `infrastructure/prisma/{prisma-product-repository.ts,prisma-settings-repository.ts,mappers.ts}`, `container.ts`, `index.ts`
- admin: `src/app/layout.tsx`, `src/app/produkty/{page.tsx,nowy/page.tsx,[id]/page.tsx}`, `src/app/ustawienia/page.tsx`, `src/features/products/{product-table.tsx,product-form.tsx,product-status-actions.tsx,actions.ts}`, `src/features/settings/{settings-form.tsx,actions.ts}`
- docs: `docs/architecture.md`, `docs/conventions.md`, `tasks/todo.md`

## Ryzyka

- **Migracja na danych:** nowe pole z domyślnym `DRAFT` zrobiłoby szkice z produktów, które są już w przepisach. Migracja musi jawnie ustawić `PUBLISHED` istniejącym wierszom. Sprawdzić też na pustej bazie (dług techniczny).
- **Miary a przepisy:** `measureId` ma `onDelete: SetNull`. Zapis „usuń wszystkie miary i dodaj od nowa” po cichu odpiąłby miary od przepisów. Dlatego aktualizacja po id i test na przepisie z seeda.
- **Brak przywracania archiwalnego:** pomyłkowa archiwizacja jest nieodwracalna z UI (do czasu operacji masowej). Dlatego potwierdzenie z listą przepisów przed archiwizacją.
- **Klucz–wartość w `AppSetting`:** wartości jako tekst, więc parsowanie i walidacja w domenie; zły wpis w bazie → wartość domyślna i log, nie wyjątek na stronie.
- **Reguła „tylko opublikowane w przepisach”** zadziała naprawdę dopiero w CRUD przepisów (dziś przepisy powstają tylko w seedzie). Tu tylko `isAvailableForNewRecipes()` w domenie i notatka w tamtym zadaniu.
- **Server Actions bez autoryzacji** to publiczne endpointy HTTP. Admin jest tylko w VPN, ale reguły statusu i walidacja są w use case'ach, nie tylko w UI.
- **Formularz kliencki a `@sano/core`:** `"use client"` nie może importować `@sano/core` (`server-only`). Typy przez `import type`, formatery z `@sano/core/format`.

## Weryfikacja

- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm format:check` czyste; `next build` admina z błędnym `DATABASE_URL` przechodzi
- [ ] migracja na bazie deweloperskiej: istniejące produkty `PUBLISHED`, web bez zmian
- [ ] skrypty domeny i use case'ów: przejścia statusów, blokada edycji, niezmienniki, kcal 4/9/4, id miar zachowane po edycji, ustawienia z domyślną wartością
- [ ] Playwright: pełny przepływ w adminie (szkic → publikacja → archiwizacja, usunięcie szkicu), błędy przy polach, ostrzeżenia, zmiana progu, przepis w web nadal z miarami
- [ ] zrzuty 1280 px: lista z filtrami, formularz, formularz z błędami, archiwizacja z listą przepisów, ustawienia

## Pytania

1. **Edycja opublikowanego produktu:** napisałeś „do momentu publikacji nadal jest możliwość edycji”. Rozumiem, że po publikacji produkt jest zamrożony (nazwa, makro, miary), a poprawka = nowy produkt + archiwizacja starego + później operacja masowa. Tak?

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
- [ ] Web: plan dnia jako **ekran startowy** (lista przepisów przenosi się pod osobny adres). Zakres: pasek tygodnia, cel kcal dnia z podsumowaniem, posiłki z porą (godzina / przedział / dowolna), wybór i „Zamień” przepisu, porcje, stany Zjedzony / Pomiń. Referencja: `docs/reference/screens/08-day-plan.png`. Do tego **menu w web** (decyzja 2026-11-30): dolny pasek zakładek (Plan dnia, Przepisy), bo dziś web ma tylko link „← Przepisy” na ekranie przepisu
- [ ] Po MVP: lista zakupów z planu (suma składników z wybranych dni, przeliczona na porcje)
- [ ] Admin: CRUD produktów (makro na 100 g, miary domowe)
- [ ] Admin: CRUD grup przepisów (lista grup do zdefiniowania)
- [ ] Admin: CRUD przepisów (składniki, zamienniki, kroki, wskazówki, zdjęcie)
- [ ] Zdjęcie potrawy (2026-11-27): upload w adminie, wyświetlanie na ekranie przepisu (nad faktami) i miniatura na liście. Schemat ma już `Recipe.imageUrl`. Do ustalenia: wolumen współdzielony vs MinIO (docs/architecture.md#integracje-zewnętrzne), serwowanie przez Route Handler, `next/image` z rozmiarami pod telefon. Seed bez zdjęć, więc UI musi działać też bez nich.
- [ ] Admin: ustawienia aplikacji w bazie + ekran „Ustawienia”. Pierwsze ustawienie: próg tolerancji kcal zamienników, domyślnie 10%.
- [ ] Admin: ostrzeżenie w formularzu zamiennika, gdy kcal odbiega od oryginału o więcej niż próg z ustawień (reguła w `packages/domain`, próg jako parametr)
- [ ] PWA (Serwist) + reverse proxy z HTTPS w VPN (ADR 002)
- [ ] Tryb offline dla zapisanego tygodnia + synchronizacja z bazą (2026-11-27). Zależy od PWA i planu dnia. Zakres do ustalenia przy planowaniu:
  - co trafia do pamięci urządzenia: plan tygodnia, przepisy z tego planu, produkty z makro (IndexedDB);
  - co można zmieniać offline (np. Zjedzony / Pomiń, porcje, wybór przepisu) i jak to kolejkować do wysłania po powrocie sieci;
  - konflikty, gdy ten sam dzień zmieniono na dwóch urządzeniach (np. ostatni zapis wygrywa, znacznik `updatedAt`);
  - konsekwencja: przeliczanie porcji offline wymaga `@sano/domain` w bundlu klienta. Domena jest czysta, więc to możliwe, ale zmienia decyzję „porcje w URL, liczone na serwerze” ze szczegółów przepisu. Potrzebny ADR.

## Dług techniczny

- [ ] Obraz `migrate` ~2 GB: odchudzić (np. `pnpm deploy` tylko `@sano/db`)
- [ ] Sprawdzić migracje na pustej bazie (świeży wolumen)
- [ ] `next.config.ts` zduplikowany w web i admin: wydzielić przy trzeciej kopii (`globals.css` już wspólny przez `@sano/ui`)
