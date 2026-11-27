# 003. Wspólny theme „Zeszyt w kratkę” w `packages/ui`

- Status: przyjęta
- Data: 2026-11-26

## Kontekst

Web (telefon, kuchnia) i admin (biurko) potrzebują wspólnego wyglądu. Wcześniej oba miały skopiowany `globals.css` z domyślną paletą Tailwinda. Inspiracja UX to Respo (kremowe tło, serif, żółty akcent), ale nie kopiujemy jego wyglądu. Chcieliśmy też uniknąć typowego wyglądu „generowanego UI” (kremowe tło z terakotą, identyczne karty z cieniem, nagłówki wersalikami).

## Decyzja

- Pakiet `@sano/ui` z trzema wejściami: `./theme.css` (tokeny Tailwind 4), `./fonts` (next/font), `.` (komponenty).
- Kierunek „Zeszyt w kratkę”: kuchenny zeszyt z przepisami.
  - Kolory (tylko te istnieją, domyślna paleta Tailwinda jest wyłączona): `paper #FBFCFD`, `sheet #FFFFFF`, `graphite #23262B`, `muted #5C6470`, `ink #22409A`, `ink-strong #1B3480`, `ink-soft #EAF0FA`, `margin #C23A3A`, `grid #DCE6F2`, `line #D5DCE5`.
  - Kontrast tekstu na papierze (WCAG AA, policzony skryptem): graphite 14,8:1, ink 9,0:1, ink-strong 11,1:1, muted 5,8:1, margin 5,2:1. Czerwień zmieniona z `#D64545` (4,26:1, poniżej AA) na `#C23A3A`.
  - Fonty: Bricolage Grotesque (nagłówki) i Atkinson Hyperlegible Next (treść i liczby, projektowany pod czytelność). Oba z `latin-ext`, hostowane lokalnie przez next/font.
  - Jeden mocny element: czerwona linia marginesu (`MarginList`), na której stoją numery kroków, a później pozycje posiłków. Kratka (`notebook-grid`) tylko w nagłówkach stron. Bez cieni i gradientów, wiersze oddzielone liniami zamiast kart.
- **Tylko jasny motyw** (zeszyt to papier), `color-scheme: light`.
- Admin: ten sam theme, gęstszy (szersza strona, mniejsze odstępy, tabele).
- Kratka rysowana w CSS (dwa `linear-gradient`), bez obrazka. Tanio przy założeniach: tylko nagłówki, bez `background-attachment: fixed` i bez animacji tła.

## Konsekwencje

- `globals.css` w aplikacjach ma 3 linie (Tailwind, theme, `@source` na `packages/ui/src`), a cały wygląd jest w jednym miejscu.
- W aplikacjach nie ma surowych kolorów: tylko tokeny (`text-ink`, `bg-paper`, `border-line`…). Kolor spoza palety oznacza zmianę w `theme.css` i w tym ADR.
- Nowy kolor tekstu trzeba sprawdzić kontrastem (cel ≥ 4,5:1 na `paper`).
- Własne `@utility` nie mogą nazywać się jak klasy generowane z tokenów (np. `bg-grid` przy `--color-grid`), bo wygrywa token.

## Rozważane alternatywy

- „Kod makro” (kolory B/T/W z jedzenia, zieleń szpinaku): odrzucony na rzecz zeszytu. Pomysł kolorowania makro można wrócić przy podsumowaniu dnia.
- „Spokojny neutralny” (grafit + jeden akcent): najbezpieczniejszy, ale bez charakteru.
- Ciemny motyw: odrzucony w MVP.
- Biblioteka komponentów (np. shadcn/ui): niepotrzebna przy kilku prostych komponentach. Do ponownej oceny przy formularzach admina.
