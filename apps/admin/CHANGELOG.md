# @sano/admin

## 0.3.1

### Patch Changes

- 04637d1: Linki do słowników miar, grup i produktów w formularzach otwierają się w nowej karcie, a po powrocie lista wyboru odświeża się bez utraty wpisanych pól.

## 0.3.0

### Minor Changes

- 30699a7: W krokach przepisu można wstawić odwołanie do składnika albo zamiennika z dowolnej części, z ilością albo jako resztę (np. {Oliwa z oliwek: 5 g}), z podglądem na żywo i przyciskiem „Wstaw składnik”.
- 6c975bc: Przepis może mieć sekcje o dowolnej nazwie (np. sos, dip, marynata) z własnymi składnikami, zamiennikami i krokami; makro na porcję liczy się na żywo ze wszystkich części.

## 0.2.0

### Minor Changes

- 0b4fded: Grupy przepisu wybiera się z rozwijanej listy wielokrotnego wyboru, z komunikatem, gdy żadna nie jest zaznaczona.
- c4b34e5: Zdjęcie potrawy: dodawanie, podmiana i usuwanie na stronie przepisu oraz miniatury w tabeli przepisów.
- 6aed5e5: Ostrzeżenie o niezgodnych kaloriach produktu pojawia się już podczas wpisywania wartości.
- 1bbfb64: Produkt w składnikach przepisu wyszukuje się po fragmencie nazwy (bez polskich znaków), a miary i filtry mają nowe listy wyboru. Nowy zamiennik od razu ustawia kursor w polu produktu.

### Patch Changes

- 1fbc151: Własna ikona panelu w karcie przeglądarki (litera S z podpisem „admin”) zamiast domyślnej ikony Next.js. Panel działa też po HTTPS w sieci Tailscale (port 8443).

## 0.1.0

Stan wyjściowy MVP, od którego zaczyna się wersjonowanie.

- Produkty: lista z wyszukiwaniem i filtrem statusu, dodawanie, edycja szkicu, publikacja, archiwizacja i usuwanie, miary domowe z wagą przy produkcie.
- Przepisy: lista, dodawanie i edycja z podglądem makro na żywo, zamienniki składników, publikacja, archiwizacja i usuwanie.
- Słowniki miar i grup przepisów (przepis może mieć kilka grup).
- Ustawienia aplikacji.
- Wersja aplikacji w górnym pasku.
