# Bieżące zadanie: wspólny theme „Zeszyt w kratkę” (web + admin)

Status: **w trakcie**, plan zaakceptowany (2026-11-26).

## Cel

Jeden pakiet `packages/ui` z tokenami Tailwind 4 i kilkoma bazowymi komponentami, używany przez web i admin. Kierunek: kuchenny zeszyt z przepisami.

- **Kolory (jasny):** papier `#FBFCFD`, kratka `#DCE6F2`, grafit (tekst) `#23262B`, atrament (główny) `#22409A`, czerwony margines `#D64545`.
- **Tylko jasny motyw** (zeszyt to papier). Decyzja z 2026-11-26.
- **Admin:** ten sam theme, gęstszy (mniejsze odstępy, bez kratki w tabelach).
- **Fonty:** Bricolage Grotesque (nagłówki) i Atkinson Hyperlegible (treść i liczby; zaprojektowany pod czytelność, co pomaga przy czytaniu z odległości w kuchni). Oba mają polskie znaki.
- **Jeden mocny element:** czerwona linia marginesu, na której stoją numery kroków przepisu, a później pozycje posiłków w dniu. Kratka tylko w nagłówkach stron. Reszta jest cicha: bez cieni i gradientów, z różnymi promieniami zależnie od hierarchii.

## Plan

- [ ] 1. **`packages/ui`:** `theme.css` (`@theme`: tokeny semantyczne `paper`, `grid`, `ink`, `margin`, `graphite`, `muted`, `line`; promienie; zmienne fontów; tylko jasny, `color-scheme: light`) oraz warstwa `base` (tło, tekst, focus).
- [ ] 2. **Fonty:** `next/font/google` z tymi samymi nazwami zmiennych (`--font-display`, `--font-body`) w obu aplikacjach. Spróbuję wspólnego `@sano/ui/fonts`; jeśli Next nie pozwoli ładować fontów z pakietu, zostanie po jednym wywołaniu w każdym `layout.tsx`.
- [ ] 3. **Komponenty** (tylko te, które od razu użyjemy): `NotebookHeader` (nagłówek strony z kratką), `MarginList` (lista numerowana na czerwonym marginesie), `Button` (warianty: główny, drugorzędny). Pozostałe dojdą przy ekranach, które ich potrzebują.
- [ ] 4. **Podpięcie:** w `globals.css` obu aplikacji `@import "@sano/ui/theme.css"` i `@source` na komponenty pakietu. Przepięcie listy (web) i tabeli (admin) z klas `stone-*` na tokeny. Znika zduplikowany `globals.css` z długu technicznego.
- [ ] 5. **Weryfikacja:**
  - kontrast WCAG policzony skryptem dla każdej pary tekst/tło (cel: AA, 4,5:1 dla tekstu);
  - typecheck, lint i build;
  - podgląd w przeglądarce (web 7410, admin 7411).
- [ ] 6. **Dokumentacja:** ADR 003 (theme, tokeny, fonty), sekcja „UI” w `docs/conventions.md` (używaj tokenów, nie surowych kolorów), `packages/ui/CLAUDE.md`.

## Ryzyka

- **Czerwony margines i kontrast:** `#D64545` na papierze może nie dać 4,5:1 dla małego tekstu. Numery kroków są duże i pogrubione (próg 3:1), ale sprawdzę to skryptem i w razie potrzeby przyciemnię kolor.
- **`next/font` z pakietu workspace:** może nie zadziałać. Plan B jest w kroku 2.
- **Kratka jako tło:** tylko w nagłówku i jako delikatny gradient CSS, bez obrazków, żeby nie męczyła wzroku przy tekście.

---

# Następne zadanie: szczegóły przepisu w web

Status: plan gotowy, czeka na theme.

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

- [ ] 1. **Core:** formater `formatServings(n)` z polską odmianą (1 porcja, 2–4 porcje, 5+ porcji, 12–14 porcji) w `@sano/core/format`. Weryfikacja skryptem na liczbach 1–25.
- [ ] 2. **Web, trasa:** `src/app/przepisy/[id]/page.tsx` według wzorca z dokumentacji Next 16: `params` i `searchParams` jako Promise, odczytywane w `<Suspense>`. Do tego `not-found.tsx` dla trasy.
- [ ] 3. **Web, ładowanie danych:** funkcja `loadRecipe(id, porcje)`, która woła `getCore().getRecipeDetails` i zamienia `NotFoundError` oraz niepoprawne id na `notFound()`. Niepoprawne `?porcje` (np. `abc`, `0`, `99`) jest ignorowane i wtedy obowiązuje bazowa liczba porcji.
- [ ] 4. **Web, komponenty** w `src/features/recipes/` (Server Components, bez `"use client"`):
  - `RecipeHeader`: nazwa, grupa, czasy, makro na porcję; placeholder zamiast zdjęcia, bo seed nie ma zdjęć;
  - `ServingsStepper`: linki −/+, zablokowane na granicach 1 i 20;
  - `IngredientList`: składnik, ilość i makro na 100 g; zamienniki w `<details>` (natywne rozwijanie, bez JS);
  - `RecipeSteps`: lista numerowana kroków oraz wskazówki.
- [ ] 5. **Web, lista:** karty na stronie głównej linkują do `/przepisy/<id>`.
- [ ] 6. **Weryfikacja:** typecheck, lint, `next build` (bez bazy), ręczne sprawdzenie przez curl i w przeglądarce (lista do szczegółów, +/−, 404).

## Pliki

- nowe: `apps/web/src/app/przepisy/[id]/page.tsx`, `apps/web/src/app/przepisy/[id]/not-found.tsx`, `apps/web/src/features/recipes/{load-recipe.ts,recipe-header.tsx,servings-stepper.tsx,ingredient-list.tsx,recipe-steps.tsx}`
- zmiany: `apps/web/src/features/recipes/recipe-list.tsx` (link), `packages/core/src/presentation/format.ts` (`formatServings`)
- bez zmian: domena, baza, use case `GetRecipeDetails` (już zwraca wszystko, czego potrzeba)

## Ryzyka

- **Cache Components:** `params` i `searchParams` to dane czasu żądania. Muszą być odczytywane w `<Suspense>`, inaczej build zgłosi blokującą trasę. Trzymam się wzorca z dokumentacji (`params.then(...)` w Suspense).
- **`notFound()` w Suspense:** musi być wywołane w ścieżce renderowania (w komponencie, który robi `await`), a nie w niezłapanej obietnicy. Sprawdzę, że niepoprawne id daje HTTP 404, a nie 200 z błędem.
- **Zaokrąglanie miar:** `formatMeasure` zaokrągla do 0,5, więc np. 1,33 sztuki pokaże się jako „1,5 x sztuka (213 g)”. Gramy są zawsze dokładne. Do oceny na żywo.

## Weryfikacja

- [ ] `pnpm typecheck` i `pnpm lint` czyste; `next build` z błędnym `DATABASE_URL` przechodzi
- [ ] `/przepisy/<id>` zwraca 200; dla 1 i 4 porcji gramy przeliczone poprawnie (porównanie z wynikiem use case'a z kroku 4 scaffoldu)
- [ ] zamienniki widoczne po rozwinięciu i przeliczone na porcje, makro na porcję się nie zmienia
- [ ] `?porcje=abc|0|99` → bazowa liczba porcji, bez błędu; nieistniejące lub niepoprawne id → 404
- [ ] przejście z listy na szczegóły działa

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

- [ ] Web: szczegóły przepisu (porcje +/-, składniki z miarami, zamienniki w podglądzie, kroki, wskazówki)
- [ ] Web: plan dnia jako **ekran startowy** (lista przepisów przenosi się pod osobny adres). Zakres: pasek tygodnia, cel kcal dnia z podsumowaniem, posiłki z porą (godzina / przedział / dowolna), wybór i „Zamień” przepisu, porcje, stany Zjedzony / Pomiń. Referencja: `docs/reference/screens/08-day-plan.png`
- [ ] Po MVP: lista zakupów z planu (suma składników z wybranych dni, przeliczona na porcje)
- [ ] Admin: CRUD produktów (makro na 100 g, miary domowe)
- [ ] Admin: CRUD grup przepisów (lista grup do zdefiniowania)
- [ ] Admin: CRUD przepisów (składniki, zamienniki, kroki, wskazówki, zdjęcie)
- [ ] Admin: ustawienia aplikacji w bazie + ekran „Ustawienia”. Pierwsze ustawienie: próg tolerancji kcal zamienników, domyślnie 10%.
- [ ] Admin: ostrzeżenie w formularzu zamiennika, gdy kcal odbiega od oryginału o więcej niż próg z ustawień (reguła w `packages/domain`, próg jako parametr)
- [ ] PWA (Serwist) + reverse proxy z HTTPS w VPN (ADR 002)

## Dług techniczny

- [ ] Obraz `migrate` ~2 GB: odchudzić (np. `pnpm deploy` tylko `@sano/db`)
- [ ] Sprawdzić migracje na pustej bazie (świeży wolumen)
- [ ] `next.config.ts` i `globals.css` zduplikowane w web i admin: wydzielić, gdy zaczną się różnić albo przy trzeciej kopii
