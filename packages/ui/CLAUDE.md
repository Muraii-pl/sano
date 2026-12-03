# packages/ui (wspólny theme i komponenty)

Zasady ogólne: ../../CLAUDE.md. Decyzje i paleta: docs/decisions/003-ui-theme.md.

- Wejścia: `@sano/ui/theme.css` (tokeny Tailwind 4, warstwa base), `@sano/ui/fonts` (`fontVariables` na `<html>`), `@sano/ui` (komponenty: `NotebookHeader`, `MarginList`, `Button`/`buttonStyles`, `SkipLink`, pola formularzy `TextField`/`SelectField` i stan `FormState`/`IDLE`/`fieldError`, ikony `TrashIcon`, `ChevronDownIcon`, `WarningIcon`, `CalendarIcon`, `UserIcon`, `SwapIcon`, `SkipIcon`, `CheckIcon`, `ArrowLeftIcon`, `ArrowRightIcon`, stałe `MAIN_CONTENT_ID`, `THEME_COLOR`), `@sano/ui/form-hooks` (`"use client"`: `useRowErrors`, `submitWithoutReset`). `@sano/ui/select` (`"use client"`: `Select`, `MultiSelect`, typ `SelectOption`): własne listy wyboru zamiast natywnego `<select>`, wartość w FormData przez ukryte `<input name>` (tylko wartości obecne w opcjach); w `apps/web` z `size="lg"` (cel dotyku 44 px); `required` sprawdza pole przy wysyłce (komunikat `requiredMessage`, fokus na pierwszym pustym polu, zatrzymanie `onSubmit`/akcji), a Server Action i tak waliduje. Plan podmiany i kolejne komponenty: `tasks/ui-backlog.md`. `toFormError` zostaje w aplikacjach (zależy od Next i błędów core).
- Lint: `pnpm lint` obejmuje ten pakiet (`eslint.config.mjs`, reguły jak w aplikacjach). Refy w komponentach klienckich trzymaj poza obiektami przekazywanymi w propsach: `react-hooks/refs` zgłasza każdy ref czytany w trakcie renderu.
- Tylko tokeny z `theme.css`. Domyślna paleta Tailwinda jest wyłączona, więc `stone-500` czy `white` po cichu nie zadziałają.
- Nowy kolor: dodaj token w `theme.css` i w ADR 003, policz kontrast na `paper` (tekst ≥ 4,5:1).
- Własne `@utility` z prefiksem (`notebook-*`, `margin-*`), nigdy w kształcie `bg-<token>` / `text-<token>`.
- Komponenty bez stanu i hooków, żeby działały w Server Components. Jeśli komponent potrzebuje stanu, oznacz plik `"use client"` i eksportuj go osobno.
- Linki wyglądające jak przycisk: `buttonStyles()` na `<Link>`. Wyłączony link to `<span role="link" aria-disabled="true" aria-label="…">`, nie `<Link>` (bez `role` czytnik ignoruje etykietę). Kwadratowy przycisk z jednym znakiem: `size: "icon"`, nie `px-0` w `className` (brak tailwind-merge). Kilka przycisków dzielących jeden wiersz po równo: `size: "fill"`. Nieodwracalne usunięcie: `variant: "danger"`, nie kolor w `className` (z tego samego powodu).
- Kratka (`notebook-grid`) tylko w nagłówkach. `MarginList` tylko dla prawdziwych sekwencji (np. kroki przepisu; nie posiłki w planie dnia, tasks/lessons.md).
- Dodając komponent: sprawdź go zrzutem (headless Chromium z `~/.cache/ms-playwright`) i skillem `web-design-guidelines`.
- Po zmianie `globals.css` lub `theme.css` dev potrafi serwować stary CSS: usuń `apps/<app>/.next/dev` (patrz tasks/lessons.md).
- Ikony (`icons.tsx`): SVG liniowe w `currentColor`, rozmiar 1em, `aria-hidden`. Przycisk z samą ikoną ma `aria-label` (nazwa dla czytnika) i `title` (podpowiedź dla myszy).
