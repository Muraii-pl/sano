# UI: własne komponenty zamiast wbudowanych

Na `master` od commitu 35deffb (wcześniej gałąź `feat/ui-select`). Plik do kontynuacji po `/clear`.

## Zrobione

- [x] `Select` i `MultiSelect` w `@sano/ui/select` (`packages/ui/src/select/`), ikona `ChevronDownIcon`.
  - Wzorzec WAI-ARIA „select-only combobox”: fokus na polu, `aria-activedescendant`, klawiatura jak w natywnej liście (strzałki, Home/End, PageUp/PageDown, Enter/Spacja, Escape, Tab, wpisywanie pierwszych liter), pozycje `disabled` pomijane, lista otwiera się w górę przy braku miejsca, zamyka się po kliknięciu obok.
  - Formularze: ukryte `<input name>` (multi: jeden na wartość, jak grupa checkboxów → `formData.getAll`), tryb kontrolowany (`value` + `onValueChange`) i niekontrolowany (`defaultValue`), `form.reset()` przywraca wartość domyślną.
  - `placeholder` w `Select` to wybieralna pusta pozycja, jak pusta `<option>` w natywnym `<select>` (np. „Wszystkie”, „Bez miary”).
  - Strona robocza `/komponenty` w adminie (`apps/admin/src/features/ui-showcase/`).
  - Sprawdzone przed review: typecheck, skrypt Playwright (26 kontroli: klawiatura, mysz, FormData, reset, błąd, blokada, otwieranie w górę, 390 px, brak błędów konsoli), zrzuty, przegląd `web-design-guidelines` (poprawione: hover, `overscroll-contain`, „wybrano N”).
  - Poza zakresem: przewijanie w poziomie na 390 px daje nawigacja admina (stan sprzed zmian, admin jest desktop-first).
- [x] Poprawki z review (2026-12-03), wszystkie uwagi:
  - Do formularza trafia tylko to, co widać: wartość spoza opcji nie jest wysyłana (`Select`: brak inputu, `MultiSelect`: tylko wartości z `options`, w ich kolejności, bez powtórzeń). Pusta lista się nie rozwija i pokazuje „Brak pozycji”.
  - Lint obejmuje `packages/ui` (`eslint.config.mjs`, skrypt `lint`); refy (`rootRef`, `triggerRef`, `listRef`) tworzy komponent i podaje do `useListbox`, który ich nie zwraca, więc `react-hooks/refs` nie ma czego zgłaszać.
  - Dostępność: w `Select` `aria-selected` ma aktywna pozycja (wzorzec APG), znacznik ✓ pokazuje wartość; `MultiSelect` ogłasza „Obiady: zaznaczono/odznaczono” (`aria-live`); `aria-controls` tylko przy otwartej liście; etykieta zablokowanego pola nie daje fokusu.
  - Zachowanie: lista przewija się tylko po zmianie z klawiatury i tylko sama (bez `scrollIntoView`), najechanie myszą jej nie przewija, dotyk nie przestawia aktywnej pozycji; próg otwierania w górę 300 px (lista 288 px), pozycja liczona na nowo przy przewinięciu i zmianie rozmiaru okna; `disabled` zamyka otwartą listę i blokuje wybór; bufor wpisywania czyszczony przy zamknięciu; tryb kontrolowany ustalany przy pierwszym renderze (ostrzeżenie przy zmianie).
  - Wygląd: `size="lg"` (44 px) dla `apps/web`, token `--radius-check` zamiast `rounded-[3px]`, wyłączona pozycja przekreślona.
  - `onValueChange` w JSDoc: ukryty input nie emituje `change`, auto-wysyłkę filtra opieraj na wartości z `onValueChange`.
  - Strona `/komponenty`: sekcja „Przypadki brzegowe”. Changeset `--empty` (strona robocza bez linku w nawigacji, prawdziwy changeset przyjdzie z podmianą w formularzach).
  - Sprawdzone: `pnpm lint` (z `packages/ui`), typecheck, format; Playwright na `/komponenty` (25 kontroli, każda uwaga z review osobno, konsola bez błędów i ostrzeżeń), zrzuty 1280 i 390 px.

## Podmiana w kodzie (po merge'u)

Kolejność od najprostszych. Po każdej: lint, typecheck, sprawdzenie formularza w przeglądarce (także wartość po błędzie walidacji, tasks/lessons.md).

- [x] (2026-12-03) `apps/web/src/features/profile/profile-form.tsx`: `SelectField` pory i grupy → `Select` z `size="lg"` (`onValueChange` zamiast `onChange={(e) => …e.target.value}`). Changeset `@sano/web`.
- [x] (2026-12-03) `apps/admin/src/features/products/product-form.tsx`: miara (`name="measureUnitId"`, wiele wierszy o tej samej nazwie, kolejność wierszy = kolejność w FormData).
- [x] (2026-12-03) `apps/admin/src/features/recipes/ingredients-editor.tsx`: produkt i miara. Produktów będzie dużo: rozważ od razu `Combobox` z wyszukiwaniem (niżej).
- [x] (2026-12-03) `apps/admin/src/features/recipes/recipe-filters.tsx` i `products/product-filters.tsx`: natywne `<select name defaultValue key>` w formularzu GET → `Select` z `name` i `defaultValue` (`key` zostaje, żeby zresetować po zmianie adresu). Filtry wysyłają się dopiero przyciskiem (decyzja 4), więc problem braku zdarzenia `change` ich nie dotyczy.
- [x] (2026-12-03) `apps/admin/src/features/recipes/recipe-form.tsx`: checkboxy grup (`name="groupId"`) → `MultiSelect` z `name="groupId"`. Błąd „co najmniej jedna grupa” przez `error`.
- [x] (2026-12-03) Usunąć `SelectField` z `@sano/ui`, gdy nie ma już użyć, i zaktualizować `packages/ui/CLAUDE.md`.
- [ ] Strona `/komponenty` zostaje do czasu Storybooka (decyzja 3); osobne zadanie: Storybook jako aplikacja obok admina i web.
- [ ] `/review` podmiany, potem `/opisy`.

## Decyzje użytkownika (2026-12-03)

1. **Przycinanie listy przez kontener z `overflow` rozwiązujemy przed podmianą w formularzach**: lista poza przepływem dokumentu (Popover API `popover="manual"` w top layer + pozycja liczona z pola, albo portal z `position: fixed`). Dziś lista jest `absolute` w polu.
2. **`required`: komunikat dla użytkownika.** Walidacja zostaje w Server Actions, ale pole z `required` pokazuje komunikat przy próbie wysyłki bez wyboru (np. „Wybierz co najmniej jedną grupę”), zamiast samego `aria-required`.
3. **Strona `/komponenty` w przyszłości przechodzi do Storybooka** obok admina i web (osobna aplikacja w monorepo). Do tego czasu zostaje jako strona robocza.
4. **Filtry (`recipe-filters`, `product-filters`) wysyłają się dopiero po akceptacji** (przycisk), nie od razu po zmianie wartości.
5. Changeset przy tej zmianie pusty; prawdziwy wpis przychodzi z podmianą w formularzach.

## Ograniczenia obecnej wersji

- ~~Lista `absolute` przycinana przez `overflow`~~: zrobione 2026-12-03 (Popover API, top layer). Otwarta lista zamyka się, gdy pole zniknie z okna albo z widoku przewijanego kontenera, jak natywny `<select>` w Chrome (poprawka po review, commit 0b4fded).
- ~~`required` to tylko `aria-required`~~: zrobione 2026-12-03 (`use-required.ts`, komunikat `requiredMessage`).
- Brak wirtualizacji: przy ponad ~50 pozycjach lepszy `Combobox` z wyszukiwaniem.
- Ogłaszanie przez czytnik (R2, R3 z review) sprawdzone tylko w drzewie dostępności Playwright, nie w NVDA ani VoiceOver: sprawdzić przy pierwszej podmianie.

## Co jeszcze możemy dodać (propozycje)

Priorytet: **P1** = przyda się przy najbliższej podmianie, **P2** = poprawi spójność, **P3** = później.

1. ~~**P1 `Combobox` (lista z wyszukiwaniem)**~~ zrobione 2026-12-03 (`select/combobox.tsx`, bez wirtualizacji): pole tekstowe filtruje pozycje (bez polskich znaków: „lo” znajdzie „Łosoś”), dla produktów w składnikach i zamiennikach. Opcjonalnie wirtualizacja długiej listy.
2. **P1 `Checkbox` / `CheckboxGroup` i `Radio` / `RadioGroup`**: dziś natywne `accent-ink`. Ten sam kwadracik co w `MultiSelect`, wspólny obszar kliknięcia z etykietą.
3. **P1 `ConfirmDialog` / `Dialog`**: potwierdzanie usunięć (przepis, produkt, grupa, miara) zamiast natychmiastowego usunięcia. Natywny `<dialog>` + `showModal()`, fokus w środku, Escape, `overscroll-contain`.
4. **P2 `SegmentedControl`**: 2–4 wzajemnie wykluczające się opcje widoczne naraz (pora: „O godzinie” / „Po poprzednim”, filtr statusu). Wygodniejsze na telefonie niż lista.
5. **P2 `NumberField` ze stepperem −/+**: gramy, porcje, kcal; `inputMode="decimal"`, przecinek jako separator, przyciski `size: "icon"`.
6. **P2 `Toast` / `StatusMessage`**: jeden komunikat „Zapisano” / błąd z `aria-live="polite"` dla `FormState` zamiast osobnych `<p>` w każdym formularzu.
7. **P2 `FieldFrame` dla wszystkich pól**: etykieta + podpowiedź + błąd w jednym miejscu (dziś osobno w `TextField` i `select/parts.tsx`).
8. **P2 `Chip` / `Tag`**: grupy przepisu na listach i jako opcja `MultiSelect` (wybrane pozycje jako chipy z „×” pod polem).
9. **P2 `MultiSelect`: „Zaznacz wszystkie” / „Wyczyść”, grupowanie opcji (`optgroup`)** i krótki opis pozycji (np. kcal przy produkcie).
10. **P3 `DatePicker` / kalendarz**: wybór dowolnej daty planu (pasek tygodnia + kalendarz z tasks/lessons.md), zamiast `<input type="date">`.
11. **P3 `TimeField`**: godzina posiłku, ten sam wygląd na Androidzie i iOS.
12. **P3 `Tabs`**: przepis (Składniki / Kroki / Wskazówki) na telefonie.
13. **P3 `Popover` / `Tooltip`**: zamienniki składnika i wyjaśnienia makro bez przechodzenia na inny ekran.
14. **P3 `Skeleton` i `EmptyState`**: dziś powtarzane ręcznie (`bg-ink-soft animate-pulse`, teksty „Nie ma jeszcze…”).
15. **P3 `Switch`**: ustawienia włącz/wyłącz w adminie.
