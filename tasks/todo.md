# Bieżące zadanie: CRUD grup przepisów

Status: **w realizacji** (plan zaakceptowany 2026-11-30). Ostatnie zakończone: CRUD produktów w adminie.

## Cel

Admin zarządza słownikiem grup przepisów (np. „Śniadania”, „Obiady”, „Desery i przekąski”) na stronie `/grupy`: dodaje, zmienia nazwę, ustawia kolejność, usuwa pustą grupę. Grupy są potrzebne przed CRUD przepisów (wybór grupy w formularzu przepisu). Web grupuje listę przepisów po grupie, więc nazwy i kolejność widać tam od razu.

## Decyzje (2026-11-30)

- Grupa to słownik jak miary: nazwa i kolejność, **bez statusu** publikacji. Pusta grupa nie pojawia się w web.
- **Kolejność ustawiana** w adminie (↑/↓), web pokazuje grupy w tej kolejności (zmiana schematu: `RecipeGroup.position`).
- Przepis należy do **jednej** grupy.
- Usunąć można tylko grupę bez przepisów. Nazwa unikalna bez rozróżniania wielkości liter, 1–50 znaków, przycięta.
- `/miary` i `/grupy` na **wspólnym komponencie słownika** (refaktor teraz).

## Plan

- [x] 1. **Baza (zmiana schematu, zaakceptowana):** (migracja `20261130150000_recipe_group_position` ręcznie, bez dryfu; istniejące grupy alfabetycznie, seed: Śniadania 0, Obiady 1) `RecipeGroup.position Int` z indeksem (bez unikalności, żeby zamiana dwóch pozycji nie kolidowała w trakcie zapisu). Migracja `recipe_group_position`: kolumna z wartościami po nazwie (`row_number()`), potem `NOT NULL`. Seed ustawia kolejność z tablicy (Śniadania, Obiady).
  - Weryfikacja: migracja, generate, seed, restart dev; pozycje w bazie; web działa.
- [x] 2. **Domena** (+ `PrismaRecipeGroupRepository` w osobnym pliku, `RecipeGroup.restore` do odczytu z bazy jak przy produktach; skrypt 25/25): `RecipeGroup` z interfejsu → klasa (`create`, `rename`, `position`), funkcja zamiany kolejności z sąsiadem; port `RecipeGroupRepository`: `findAll` (po kolejności), `findById`, `isNameTaken`, `save`, `saveOrder`, `delete`, `countRecipes(ids)`.
  - Weryfikacja: skrypt (nazwy, przesunięcie na granicy listy).
- [x] 3. **Core** (skrypt 18/18, wcześniejsze use case'y 53/53; `list-recipe-groups.ts` zastąpiony przez `recipe-groups.ts`): `ListRecipeGroups` z liczbą przepisów, `CreateRecipeGroup` (na końcu listy), `RenameRecipeGroup`, `MoveRecipeGroup` (góra / dół), `DeleteRecipeGroup` (tylko pusta, komunikat z `formatCount`); `ConflictError` dla zajętej nazwy; wyścigi przy usuwaniu jak w miarach. `ListRecipes` sortuje przepisy po kolejności grupy, potem po nazwie, więc web pokazuje grupy w ustawionej kolejności.
  - Weryfikacja: skrypt na bazie: lista z licznikami, dodanie, duplikat, rename i przesunięcie widoczne w `listRecipes`, usunięcie niepustej odrzucone, pustej działa; sprzątanie.
- [x] 4. **Admin: wspólny komponent słownika** (`DictionaryEditor`; etykiety to funkcje, więc każdy słownik ma mały komponent kliencki z konfiguracją, np. `MeasureUnitsEditor`; `r5a` 12/12 bez zmian w teście) wydzielony z `features/measures/` do `features/dictionary/`; `/miary` przepięte bez zmiany zachowania (opcjonalne przyciski ↑/↓ tylko dla grup).
  - Weryfikacja: test Playwright słownika miar (`r5a`) bez zmian.
- [ ] 5. **Admin: strona `/grupy`** + link „Grupy” w nawigacji (po „Przepisy”), Server Actions w `features/recipe-groups/actions.ts`.
  - Weryfikacja: Playwright: dodanie, duplikat, zmiana nazwy i kolejności widoczne w web, usunięcie pustej, brak „Usuń” przy niepustej, ↑ wyłączone na pierwszej i ↓ na ostatniej; zrzut 1280 px.
- [ ] 6. **Dokumentacja i domknięcie:** RecipeGroup w docs/architecture.md (zamyka TODO „czy może do kilku?”), notatka w zadaniu CRUD przepisów (wybór grupy z listy), lint, typecheck, build bez bazy, `/review`.

## Pliki

- baza: `packages/db/prisma/schema.prisma`, migracja `*_recipe_group_position`, `prisma/seed.ts`
- domena: `packages/domain/src/recipes/{recipe-group.ts,recipe-repository.ts}`, `index.ts`
- core: `application/recipes/{list-recipe-groups.ts,recipe-groups.ts,list-recipes.ts,dto.ts}`, `infrastructure/prisma/prisma-recipe-repository.ts`, `container.ts`, `index.ts`
- admin: `src/features/dictionary/*` (nowe), `src/features/measures/*`, `src/features/recipe-groups/*`, `src/app/grupy/page.tsx`, `src/features/navigation/admin-nav.tsx`
- docs: `docs/architecture.md`, `tasks/todo.md`

## Ryzyka

- **Refaktor `/miary`** może zepsuć działający słownik: osobny krok i test `r5a` przed dodaniem grup.
- **Zmiana nazwy i kolejności działa od razu w web**: zamierzone, ale literówka też jest od razu widoczna.
- **Kolejność bez unikalności w bazie:** dwa równoległe przesunięcia mogą dać dwie grupy z tą samą pozycją. Przy jednym adminie akceptowalne; odczyt sortuje po pozycji, potem po nazwie, więc wynik jest stabilny, a kolejne przesunięcie to naprawia.
- **Wyścig nazwy:** `name @unique` w bazie rozróżnia wielkość liter (jak przy produktach i miarach).

## Weryfikacja

- [ ] lint, typecheck, format; `next build` admina i web bez bazy
- [ ] migracja na bazie deweloperskiej, web bez zmian poza kolejnością
- [ ] skrypty domeny i use case'ów (scratchpad)
- [ ] Playwright: słownik miar bez zmian (`r5a`), test grup, nazwa i kolejność widoczne w web
- [ ] zrzut `/grupy` 1280 px

---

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
- [ ] Web: plan dnia jako **ekran startowy** (lista przepisów przenosi się pod osobny adres). Zakres: pasek tygodnia, cel kcal dnia z podsumowaniem, posiłki z porą (godzina / przedział / dowolna), wybór i „Zamień” przepisu, porcje, stany Zjedzony / Pomiń. Referencja: `docs/reference/screens/08-day-plan.png`. Do tego **menu w web** (decyzja 2026-11-30): dolny pasek zakładek (Plan dnia, Przepisy), bo dziś web ma tylko link „← Przepisy” na ekranie przepisu
- [ ] Po MVP: lista zakupów z planu (suma składników z wybranych dni, przeliczona na porcje)
- [x] Admin: CRUD produktów (makro na 100 g, miary domowe ze słownika, cykl życia, ustawienia) — 2026-11-30
- [ ] Admin: CRUD grup przepisów (lista grup do zdefiniowania)
- [ ] Admin: CRUD przepisów (składniki, zamienniki, kroki, wskazówki, zdjęcie). Ustalone przy CRUD produktów:
  - przepis też ma status szkic / opublikowany / archiwalny, a web pokazuje tylko opublikowane (zmiana schematu, wcześniejsze przepisy → opublikowane, jak przy produktach);
  - jako składnik i zamiennik można wybrać tylko opublikowany produkt (`Product.isAvailableForNewRecipes()`), także przy edycji istniejącego przepisu;
  - przepis z archiwalnym produktem oznaczony na liście w adminie (podpowiedź: dodaj zamiennik), a na stronie produktu link do edycji przepisu (TODO w `product-details.tsx`);
  - miara składnika wybierana z miar danego produktu (`HouseholdMeasure`).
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
