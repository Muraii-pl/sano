# Bieżące zadanie: CRUD grup przepisów

Status: **w realizacji, wersja 2** (zaakceptowana 2026-11-30). Ostatnie zakończone: CRUD produktów w adminie.

## Cel

Admin zarządza słownikiem grup przepisów na stronie `/grupy`: dodaje, zmienia nazwę, usuwa grupę (z przepisami tylko wtedy, gdy każdy zachowa inną). Grupy to **etykiety**: przepis może mieć kilka grup (np. „Śniadania” i „Do 400 kcal”). Grupy są potrzebne przed CRUD przepisów (wybór grup w formularzu przepisu). Web grupuje listę przepisów po grupach.

## Decyzje

- 2026-11-30, wersja 1 (cofnięte): jedna grupa na przepis, kolejność ↑/↓.
- **2026-11-30, wersja 2:** przepis może mieć **wiele grup**; grupy **bez ustawianej kolejności** (po nazwie, po polsku). Słownik bez statusu; nazwa unikalna bez rozróżniania wielkości liter, 1–50 znaków. `/miary` i `/grupy` na wspólnym komponencie słownika.

## Zrobione (wersja 1)

- [x] 1. Baza: `RecipeGroup.position` (commit `70c4495`) → do usunięcia w kroku 6.
- [x] 2. Domena: `RecipeGroup` jako klasa, repozytorium (`eb0072b`) → usunąć kolejność i `moveRecipeGroup`.
- [x] 3. Core: use case'y grup (`359d4c4`) → usunąć `MoveRecipeGroup`, liczniki z tabeli łączącej.
- [x] 4. Wspólny komponent słownika (`3764156`) → bez zmian (strzałki są opcjonalne).
- [x] 5. Strona `/grupy` (niezacommitowana) → bez strzałek; w web sekcje w kolejności z `listRecipeGroups` (aplikacja nie sortuje sama, poprawka po review).

## Plan (wersja 2)

- [x] 6. **Baza (zmiana schematu, do akceptacji):** (migracja `20261130180000_recipe_group_membership` ręcznie: 3 przypisania przeniesione 1:1, bez dryfu; seed z grupą „Do 450 kcal”; kroki 6–8 razem) nowa migracja `recipe_group_membership` (bez resetu bazy):
  - tabela łącząca `RecipeGroupMember { recipeId, groupId }` z kluczem na parze; usunięcie przepisu usuwa jego przypisania (`Cascade`), usunięcie grupy usuwa jej przypisania (`Cascade`; regułę „przepis zachowa inną grupę” pilnuje use case);
  - przeniesienie obecnych `Recipe.groupId` do tabeli, potem usunięcie `Recipe.groupId` i `RecipeGroup.position`;
  - seed: przepisy z listą grup.
  - Weryfikacja: migracja, generate, seed, restart dev; liczba przypisań = liczba przepisów sprzed migracji.
- [x] 7. **Domena:** (skrypt `verify-groups` 18/18) `Recipe.groupIds` (patrz pytanie 1), filtr `findAll({ groupId })` po przypisaniu; `RecipeGroup` bez `position`, bez `moveRecipeGroup` i `at()`; sortowanie grup po nazwie.
  - Weryfikacja: skrypt (przepis z 2 grupami, bez grup, powtórzona grupa).
- [x] 8. **Core:** (use case'y 53/53, domena 67/67) `RecipeSummaryDto.groups: { id, name }[]` zamiast `groupId` / `groupName`, `RecipeDetailsDto.groupNames: string[]`; `ListRecipes`, `GetRecipeDetails`; use case'y grup bez `MoveRecipeGroup`; `countRecipes` z tabeli łączącej.
  - Weryfikacja: skrypty use case'ów (grupy, przepisy).
- [x] 9. **Web:** (Playwright: przepis w każdej swojej sekcji, grupy po przecinku na ekranie przepisu) lista: przepis w sekcji każdej swojej grupy (grupy po nazwie, patrz pytanie 3); ekran przepisu: grupy po przecinku pod tytułem.
  - Weryfikacja: curl + Playwright (przepis z 2 grupami widoczny w obu sekcjach), zrzut 390 px.
- [x] 10. **Admin:** (Playwright `/grupy` 12/12, `r5a` 12/12; usuwanie używanej grupy z potwierdzeniem, kosz jako ikona `TrashIcon` w `@sano/ui`, strzałki usunięte ze wspólnego edytora) `/grupy` bez strzałek; tabela przepisów: kolumna „Grupy” (po przecinku).
  - Weryfikacja: Playwright `/grupy` (dodanie, duplikat, zmiana nazwy widoczna w web, usunięcie pustej), `r5a` bez zmian.
- [x] 11. **Dokumentacja i domknięcie** (architecture: RecipeGroup jako etykiety i rola w web; notatka w CRUD przepisów; review 2026-11-30: poprawione B1 (usunięcie grupy atomowe z blokadą przepisów, `Recipe.restore`), B2 (sortowanie grup tym samym collatorem co słowniki, web bez własnego sortowania), B3 (błąd ostatniej operacji), R1 (`role="alert"`), R2 (komunikat bez instrukcji, 3 nazwy + licznik), R3 (lekkie zapytanie w transakcji), R6 („Anuluj”), S1–S6; R4 dług jak przy miarach; R5: migracje zostają): RecipeGroup w docs/architecture.md (etykiety, wiele na przepis), notatka w zadaniu CRUD przepisów (wybór wielu grup), lint, typecheck, build bez bazy, `/review`.

## Pliki

- baza: `schema.prisma`, migracja `*_recipe_group_membership`, `seed.ts`
- domena: `recipes/{recipe.ts,recipe-group.ts,recipe-repository.ts}`, `index.ts`
- core: `application/recipes/{dto.ts,list-recipes.ts,get-recipe-details.ts,recipe-groups.ts}`, `infrastructure/prisma/{mappers.ts,prisma-recipe-repository.ts,prisma-recipe-group-repository.ts}`, `container.ts`, `index.ts`
- web: `features/recipes/{recipe-list.tsx,recipe-details.tsx}`
- admin: `features/recipe-groups/*`, `features/recipes/recipe-table.tsx`
- docs: `docs/architecture.md`, `tasks/todo.md`

## Ryzyka

- **Migracja na danych:** przypisania trzeba przenieść przed usunięciem `Recipe.groupId`; sprawdzić liczbę przed i po.
- **Przepis w kilku sekcjach listy w web:** ten sam przepis pojawi się kilka razy (zamierzone przy grupowaniu po etykietach). Klucze React i `aria-labelledby` muszą być unikalne w obrębie sekcji.
- **Kolejność sekcji po nazwie:** „Do 400 kcal” stanie przed „Śniadaniami”. Jeśli to będzie przeszkadzać, wróci temat kolejności (świadomie odrzucony 2026-11-30).
- **Commity wersji 1 zostają w historii** (pozycja grup dodana i usunięta) — bez przepisywania historii.

## Odpowiedzi (2026-11-30)

1. Przepis ma **co najmniej jedną** grupę.
2. Grupę z przepisami **można usunąć**, o ile każdy przepis zachowa inną grupę; inaczej błąd z listą przepisów, które zostałyby bez grupy.
3. **Web nie ma ogólnej listy przepisów.** Docelowo: menu dnia użytkownika z posiłkami; każdy posiłek ma (konfigurowalnie, per użytkownik) grupę, z której „Zmień przepis” pokazuje przepisy. Obecna lista w web jest tymczasowa (do planu dnia).
4. Kolejność grup po nazwie jest OK.

Kroki 6–8 robione razem: po zmianie schematu wygenerowany klient nie ma `Recipe.groupId`, więc core nie przejdzie typechecku bez domeny i use case'ów.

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
- [ ] Web: plan dnia jako **ekran startowy** (lista przepisów przenosi się pod osobny adres). Zakres: pasek tygodnia, cel kcal dnia z podsumowaniem, posiłki z porą (godzina / przedział / dowolna), wybór i „Zamień” przepisu, porcje, stany Zjedzony / Pomiń. Referencja: `docs/reference/screens/08-day-plan.png`. Do tego **menu w web** (decyzja 2026-11-30): dolny pasek zakładek, bo dziś web ma tylko link „← Przepisy” na ekranie przepisu. **Przepływ (2026-11-30):** web nie ma ogólnej listy przepisów; ekran główny to menu dnia **danego użytkownika** z podziałem na posiłki; każdy posiłek ma (konfigurowalne per użytkownik) grupę przepisów, a „Zmień przepis” pokazuje przepisy z tej grupy (`listRecipes({ groupId })`). Wymaga pojęcia użytkownika w web (dziś brak) — do ustalenia przy planowaniu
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
