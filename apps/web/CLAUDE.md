@AGENTS.md

# apps/web (Next.js, PWA użytkownika)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy aplikacji użytkownika.

- App Router. Domyślnie Server Components, a `"use client"` tylko tam, gdzie potrzebna jest interakcja (np. przyciski Zjedzony / Pomiń, wybór daty, formularz profilu). Licznik porcji to linki z serwera (`?porcje=N`), nie komponent kliencki.
- Odczyt danych w Server Components, mutacje (plan dnia, wybór przepisu, stan posiłku) przez Server Actions. Posiłek w planie to zawsze 1 porcja; porcje zmienia się tylko na ekranie przepisu (`?porcje=`), bez zapisu. Jedno i drugie przez use case'y z `@sano/core`.
- Przeliczeń porcji i makro nie implementuj w komponentach, używaj `packages/domain`.
- Mobile-first: projektuj pod ekran telefonu.
- Teksty UI po polsku.
- Własny wygląd aplikacji: zrzuty z docs/reference/ to referencja układu, nie wzór graficzny.
- PWA (ADR 009): `app/manifest.ts`, ikony z `app/icon.svg` (`pnpm pwa:icons`, nie edytuj PNG ręcznie), ręczny service worker `public/sw.js` (zwykły JS, bez bundlera) rejestrowany w `features/pwa` tylko w produkcji, strona `/offline` w pełni statyczna (bez bazy, ciasteczek i `connection()`). SW nie trzyma stron ani danych: nawigacje z sieci, bez sieci `/offline`. Sprawdzaj go na `next build` + `next start`, nie w `pnpm dev`. Tryb offline zapisanego tygodnia z synchronizacją to osobne zadanie (tasks/todo.md).
- Komendy (z roota): `pnpm --filter @sano/web dev|build|lint|typecheck`. Port 7410.
- Dane z bazy tylko przez `getWebCore()` z `@sano/core/web`: odczyt opublikowanych przepisów i grup, profile (`profiles.*`) i plan wybranego dnia (`day.resolve|get|week|chooseRecipe|changeState`, zapis tylko w planowaniu, ADR 005). Operacje admina (`@sano/core/admin`) i `@sano/db` blokuje ESLint. Nowa potrzeba web = nowy use case wystawiony w fasadzie web (ADR 004). Komponent czytający bazę: `await connection()` + `<Suspense>` w stronie.
- Profil (ADR 005): ciasteczko `sano-profile` (`features/profile/current-profile.ts`). Odczyt w Server Components przez `loadCurrentProfile()` (brak albo nieistniejący profil = `null` → wybór profilu, bez błędu), zapis i usunięcie ciasteczka tylko w Server Actions (usuwania samych profili nie ma). Akcje planu biorą profil z ciasteczka, nie z formularza.
- Wybrany dzień: ciasteczko sesyjne `sano-day` (`features/day-plan/selected-day.ts`, poprawność daty sprawdza core: `day.resolve`). Formularze planu odsyłają `PlanContext` (profil, dzień, wersja szablonu) w ukrytych polach (`PlanContextFields`), żeby zmiana nie trafiła w inny dzień ani profil niż widoczny.
- Ekrany: `/` (tydzień pon–nd z kalendarzem i plan wybranego dnia, albo wybór profilu), `/posilek/N` (wybór przepisu tylko z grupy posiłku, bez przełączania grup; wyszukiwarka w `?szukaj=`), `/profil` i `/profil/nowy` (cel kcal, szablon posiłków), `/przepisy/<id>?porcje=N`. Bez ogólnej listy przepisów i bez daty dnia w adresie. Dolny pasek zakładek: Dzień, Profil.
- Formularze: pola i stan z `@sano/ui` (`TextField`, `FormState`), listy wyboru z `@sano/ui/select` (`Select` z `size="lg"`), wysyłka przez `submitWithoutReset` i błędy wierszy przez `useRowErrors` z `@sano/ui/form-hooks`; `toFormError` w `features/forms/action-result.ts`. Cele dotyku ≥ 44 px (`Button` `md` / `icon` / `fill`, nie `sm`).
- Plan dnia (karta posiłku): kcal przepisu w linii z nazwą, makro kompaktowe (`MacroFacts`), akcje Zmień / Pomiń / Zjedzony w jednej linii (`Button` `size: "fill"` z ikoną). Zjedzony i pominięty posiłek zwinięty: plakietka stanu, makro pod `<details>`; pominięty przekreślony w kolorze `muted` (bez `opacity`, kontrast ≥ 4,5:1). Zablokowany Zjedzony (przyszły dzień): `aria-disabled` z jedną podpowiedzią na dzień (`aria-describedby`), nie `disabled`. Podsumowanie dnia: spożyte na tle celu, zaplanowane, tabela makro (`th scope`).
