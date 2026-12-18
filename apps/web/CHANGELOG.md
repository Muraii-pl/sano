# @sano/web

## 0.5.0

### Minor Changes

- 0f30387: Tryb offline: bez sieci widać plan dwóch tygodni, przepisy z planu i listy zakupów z ostatniej wizyty, można oznaczać posiłki i odhaczać zakupy, a zmiany wysyłają się po powrocie sieci (z komunikatem o tych, których nie dało się zapisać).

### Patch Changes

- 3f17f59: Dolne menu (Dzień, Zakupy, Profil) pokazuje się tylko przy wybranym profilu: nie ma go na ekranie wyboru domownika, przy tworzeniu nowego profilu ani na stronie przepisu otwartej bez profilu.

## 0.4.0

### Minor Changes

- ab7e135: Lista zakupów z planu (zakładka „Zakupy”): wybrane dni, suma składników po produktach, porcje do kupienia dla każdego przepisu, odhaczanie i udostępnianie innemu domownikowi ze zmianami na żywo.

## 0.3.0

### Minor Changes

- 6c975bc: Na ekranie przepisu widać dodatkowe części, np. sos albo dip, z własnymi składnikami i krokami. Licznik porcji przelicza je razem z resztą, a ich kalorie wliczają się do przepisu i planu dnia (po dodaniu sekcji do przepisu zmienią się też kcal w zapisanych dniach z tym przepisem).
- 30699a7: W krokach przepisu widać, ile danego składnika użyć w tym miejscu (np. część oliwy do smażenia, reszta do sosu), przeliczone na wybraną liczbę porcji.

## 0.2.0

### Minor Changes

- 1fbc151: Aplikację można zainstalować na telefonie (ikona na ekranie początkowym, pełny ekran), a bez internetu pokazuje stronę „Brak połączenia” z przyciskiem „Spróbuj ponownie”. Działa po HTTPS w sieci Tailscale.
- c4b34e5: Zdjęcie potrawy na ekranie przepisu oraz miniatury na liście wyboru przepisu i w planie dnia.
- 0b4fded: Na ekranie przepisu rozpisanego na kilka porcji widać zalecaną liczbę porcji.

### Patch Changes

- 1bbfb64: Pora i grupa posiłku w profilu wybiera się z nowej listy, wygodniejszej na telefonie.

## 0.1.0

Stan wyjściowy MVP, od którego zaczyna się wersjonowanie.

- Profile użytkowników: wybór, utworzenie, zmiana celu kcal i szablonu posiłków.
- Plan tygodnia (pon–nd) na stronie głównej i wybór dowolnego dnia z kalendarza.
- Plan dnia: posiłki z szablonu (każdy to 1 porcja przepisu), wybór przepisu tylko z grupy posiłku, stany Zjedzony i Pomiń z cofnięciem.
- Podsumowanie dnia: zjedzone kcal na tle celu, zaplanowane kcal i makroskładniki.
- Szczegóły przepisu: składniki i zamienniki przeliczone na porcje, makroskładniki, kroki.
- Wersja aplikacji na dole strony Profil.
