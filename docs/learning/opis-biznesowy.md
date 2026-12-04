# Sano: opis biznesowy

Stan na: 2026-12-04 (commit 8c30b83)

Dokument do nauki i do rozmowy rekrutacyjnej. Opisuje produkt, nie implementację. Kontekst techniczny w jednym zdaniu: dwie aplikacje webowe (aplikacja użytkownika na telefon i panel admina) na wspólnej bazie i wspólnej logice reguł, uruchamiane na domowym serwerze.

---

## 1. Sano w 30 sekund

Ułożenie jadłospisu na cały dzień tak, żeby zmieścić się w kaloriach, wymaga liczenia gramatur i makroskładników dla każdego przepisu i każdej liczby porcji. Sano jest dla domowników, którzy planują posiłki na tydzień: każdy ma profil z celem kcal i stałym układem posiłków, a do każdego posiłku wybiera przepis z przypisanej grupy. Aplikacja liczy makro dnia (każdy posiłek to jedna porcja), pokazuje, ile zjedzono i zaplanowano na tle celu, a przy gotowaniu przelicza gramy składników i miary domowe na dowolną liczbę porcji. Wyróżnia ją porządek w danych: gramy jako jedyne źródło prawdy, zamienniki składników tylko do podglądu i katalog produktów z kontrolą spójności kalorii.

---

## 2. Problem i kontekst

**Problem.** Kto planuje posiłki pod konkretną liczbę kalorii, zwykle robi to w głowie albo w arkuszu:

- przepis jest na 2 porcje, a gotuje się na 3, więc trzeba przeliczyć każdy składnik;
- „2 łyżki oliwy” nic nie mówi o kaloriach, dopóki nie zamieni się ich na gramy;
- trzeba zsumować kcal i makro wszystkich posiłków dnia i porównać z celem;
- w domu jest kilka osób, każda je inaczej i ma inny cel.

Sano przejmuje te obliczenia. Użytkownik podejmuje decyzje (co zje, co już zjadł, a co pomija), aplikacja liczy.

**Inspiracja: Respo.** Zrzuty ekranów z Respo leżą w `docs/reference/screens/` i służą tylko jako referencja przepływu i układu ekranów (`docs/reference/README.md`, `CLAUDE.md`).

| Bierzemy z Respo                                                    | Świadomie nie bierzemy                                                                 |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Plan dnia jako ekran główny z paskiem tygodnia                      | Marki, grafik, zdjęć i treści przepisów (zakaz w `CLAUDE.md`)                          |
| Posiłki z porą: godzina, przedział albo „dowolna pora dnia”         | Losowania przepisów do nowego dnia (ADR 005: puste posiłki z „Wybierz przepis”)        |
| Przepis z licznikiem porcji, składniki w miarach domowych i gramach | Wyboru zamiennika przez użytkownika (zamienniki tylko do podglądu, lessons 2026-11-26) |
| Rozwijany podgląd zamienników składnika                             | Aktywności, nawodnienia i kroków (poza zakresem, `docs/architecture.md`)               |
| Akcje Zjedzony / Pomiń i cel kcal                                   | Wyglądu: własny theme „Zeszyt w kratkę” (ADR 003)                                      |

---

## 3. Użytkownicy i role

### Osoba planująca posiłki (profil, bez logowania)

Domownik z dostępem do sieci VPN. Nie ma konta: zakłada profil w aplikacji i wybiera go z listy (ADR 005).

- **Cele:** zaplanować posiłki na dni tygodnia, zmieścić się w dziennym celu kcal, wiedzieć, ile gramów czego odważyć.
- **Typowy dzień użycia:**
  1. Otwiera aplikację na telefonie, widzi tydzień pon–nd z zaplanowanymi kcal pod każdym dniem i plan dzisiejszego dnia.
  2. Wybiera dzień (z paska albo z kalendarza), przy pustym posiłku klika „Wybierz przepis” i dostaje listę przepisów tylko z grupy tego posiłku, z wyszukiwarką.
  3. Widzi kcal i makro każdego posiłku (zawsze 1 porcja przepisu) i podsumowanie dnia: spożyte kcal na tle celu, zaplanowane kcal z komunikatem („Zostało … do celu”, „Plan osiąga cel.”, „Ponad cel o …”) i tabelę makro spożyte / zaplanowane.
  4. Przy gotowaniu otwiera przepis i ustawia liczbę porcji, np. 3 dla całej rodziny: składniki w miarach domowych i gramach, zamienniki w podglądzie, kroki i wskazówki. To niczego nie zmienia w planie.
  5. W ciągu dnia oznacza posiłki przyciskami Zjedzony albo Pomiń (drugi klik cofa). Zjedzony i pominięty posiłek zwija się do nagłówka z plakietką stanu, makro rozwija się na żądanie.
  6. Na ekranie Profil zmienia cel kcal albo szablon posiłków (nazwa, pora, grupa każdego posiłku).
- **Czego nie może:**
  - wybrać przepisu spoza grupy posiłku (domena odrzuca, `packages/domain/src/meal-planning/day-plan.ts`);
  - wybrać zamiennika składnika ani dodać go do planu;
  - zobaczyć szkiców przepisów ani wybrać archiwalnego przepisu;
  - edytować przepisów, produktów i ustawień (to robi admin);
  - przeglądać ogólnej listy wszystkich przepisów (świadomie jej nie ma, ADR 005);
  - usunąć profilu (w aplikacji nie ma takiej operacji, `apps/web/CLAUDE.md`). Może tylko „Zmień profil”: aplikacja zapomina wybór i wraca do listy profili (`apps/web/src/features/profile/actions.ts`);
  - ustawić liczby porcji posiłku w planie (posiłek to zawsze 1 porcja; porcje tylko na ekranie przepisu, bez zapisu, lessons 2026-12-02);
  - oznaczyć posiłku jako zjedzony w przyszłym dniu albo bez przepisu (przycisk Zjedzony jest wtedy zablokowany z podpowiedzią „To przyszły dzień: posiłki oznaczysz jako zjedzone w dniu posiłku albo później.”, a pusty posiłek ma tylko Pomiń);
  - zainstalować aplikacji jako ikony na telefonie ani korzystać z niej bez sieci (PWA i tryb offline planowane, dziś brak manifestu i service workera, `apps/web/CLAUDE.md`).

### Administrator treści (panel admina)

Osoba, która wprowadza i utrzymuje bazę przepisów. Pracuje przy biurku, w osobnej aplikacji (`apps/admin/CLAUDE.md`).

- **Cele:** dodać produkty z wartościami odżywczymi, zbudować z nich przepisy z zamiennikami, przypisać przepisy do grup, opublikować je dla użytkowników.
- **Typowy dzień użycia:**
  1. Dodaje produkt (makro na 100 g, miary domowe z wagą), dostaje ostrzeżenie pod polami już w trakcie pisania, jeśli kcal nie zgadzają się z makro, i publikuje go.
  2. Tworzy przepis jako szkic: nazwa, grupy, czasy, porcje bazowe, składniki z gramaturą i miarą, zamienniki, kroki, wskazówki. Makro na porcję i ostrzeżenia o kcal zamienników widzi na żywo.
  3. Publikuje przepis, gdy jest kompletny. Poprawia opublikowane przepisy, archiwizuje nieaktualne.
  4. Zarządza słownikami grup i miar oraz progami ostrzeżeń w Ustawieniach.
- **Czego nie może:**
  - edytować opublikowanego produktu (poprawka = nowy produkt + archiwizacja starego);
  - cofnąć statusu (archiwalny nie wraca do opublikowanych);
  - usunąć niczego poza szkicem;
  - usunąć grupy, która jest jedyną grupą jakiegoś przepisu albo jest używana w szablonie profilu;
  - opublikować przepisu bez składnika, kroku albo z archiwalnym produktem;
  - dodać zdjęcia potrawy (upload planowany, `docs/architecture.md`, `tasks/todo.md`);
  - zarządzać profilami użytkowników.

---

## 4. Propozycja wartości

| Co użytkownik zyskuje                                             | Funkcja, która to daje                                                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Nie liczy gramatur ręcznie                                        | Licznik porcji na ekranie przepisu przelicza gramy, miary domowe i makro                                                               |
| Wie, ile odważyć, nawet gdy przepis podaje „łyżkę”                | Miara domowa zawsze z gramami w nawiasie, np. „2 x sztuka (320 g)”                                                                     |
| Widzi, czy mieści się w celu                                      | Podsumowanie dnia: spożyte kcal na tle celu, zaplanowane z komunikatem „zostało / osiąga cel / ponad cel”, makro spożyte i zaplanowane |
| Wie, co już zjadł, a co jeszcze przed nim                         | Przyciski Zjedzony / Pomiń z cofnięciem na karcie posiłku                                                                              |
| Gotuje dla kilku osób, a plan liczy tylko jego                    | Posiłek w planie to 1 porcja, liczba porcji do gotowania tylko na ekranie przepisu                                                     |
| Planuje cały tydzień, nie tylko dziś                              | Pasek tygodnia pon–nd z kcal pod każdym dniem, kalendarz z dowolną datą                                                                |
| Nie musi za każdym razem układać dnia od zera                     | Szablon posiłków profilu: nowy dzień powstaje z szablonu                                                                               |
| Wybiera szybko i trzyma się swoich założeń                        | Wybór przepisu tylko z grupy posiłku, z wyszukiwarką                                                                                   |
| Wie, czym zastąpić składnik, którego nie ma                       | Podgląd zamienników z gramaturą dobraną do podobnych kcal                                                                              |
| Kilka osób w domu, każda z własnym planem                         | Profile z osobnym celem kcal, szablonem i planami dni                                                                                  |
| Ufa liczbom                                                       | Katalog produktów z kontrolą spójności kcal i zamrożeniem opublikowanych produktów                                                     |
| Wie, jaką wersję aplikacji ma przed sobą i co się w niej zmieniło | Numer wersji na dole `/profil` (web) i w górnym pasku (admin), `CHANGELOG.md` po polsku (ADR 006)                                      |

Dla właściciela serwera: wiadomo, która wersja każdej aplikacji jest wdrożona (etykieta obrazu Dockera) i co w niej zmieniono.

Dla admina: makro i ostrzeżenia na żywo w formularzach przepisu i produktu (literówkę w kaloriach widać, zanim zapisze), cykl życia treści (szkic, publikacja, archiwum), słowniki zamiast wolnego tekstu.

---

## 5. Zakres MVP

### Co jest (działa w kodzie)

**Aplikacja użytkownika** (ekrany: `/`, `/posilek/N`, `/profil`, `/profil/nowy`, `/przepisy/<id>`):

- wybór i zakładanie profilu, edycja nazwy, celu kcal i szablonu posiłków (1–8 posiłków);
- tydzień pon–nd i kalendarz, plan wybranego dnia, także przeszłego;
- wybór przepisu do posiłku z grupy posiłku, z wyszukiwarką;
- kcal i makro posiłku liczone zawsze z 1 porcji przepisu (bez licznika porcji w planie);
- stany posiłku Zjedzony / Pominięty z cofnięciem (przełączniki na karcie posiłku, akcje Zmień / Pomiń / Zjedzony w jednej linii, zjedzony i pominięty posiłek zwinięty);
- podsumowanie dnia: spożyte kcal na tle celu, zaplanowane kcal z komunikatem względem celu, tabela makro spożyte / zaplanowane;
- szczegóły przepisu z licznikiem porcji i informacją „Zalecana liczba porcji: N” (tylko gdy przepis jest rozpisany na więcej niż 1 porcję; do policzenia składników do przygotowania, bez zapisu w planie), składnikami, zamiennikami, krokami i wskazówkami;
- numer wersji aplikacji na dole strony `/profil` (ADR 006);
- działa w przeglądarce telefonu i tylko z siecią. Instalacja jako aplikacja (PWA) i tryb offline są planowane (`docs/architecture.md`).

**Panel admina** (ekrany: Przepisy, Grupy, Produkty, Miary, Ustawienia):

- produkty z makro na 100 g, miarami domowymi i cyklem życia; filtry list przepisów i produktów wysyłają się przyciskiem „Filtruj”;
- przepisy ze składnikami i zamiennikami (produkt wyszukuje się po fragmencie nazwy, bez polskich znaków; nowy zamiennik od razu ustawia kursor w polu produktu), krokami, wskazówkami, wieloma grupami i cyklem życia;
- słowniki grup i miar;
- progi ostrzeżeń kcal (produkt, zamiennik), z ostrzeżeniem na żywo: o kcal zamiennika w formularzu przepisu (2026-11-30) i o kcal produktu w formularzu produktu, nowym i szkicu (commit 15bbfe8). Opublikowany lub archiwalny produkt pokazuje ostrzeżenie z zapisanych wartości, z linkiem do Ustawień;
- numer wersji aplikacji w górnym pasku (ADR 006);
- bez zdjęć przepisów: pole w danych jest, upload planowany.

### Czego świadomie nie ma

| Brak                                                   | Dlaczego                                                                                                               | Źródło                 |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Logowanie i konta                                      | Dostęp tylko przez VPN dla zaufanych domowników. Konta to hasła, sesje i reset hasła bez zysku dla tej grupy           | ADR 005, ADR 002       |
| Logowanie w adminie                                    | Jak wyżej. Bezpieczeństwo zapewnia wyłącznie VPN, admin to osobna aplikacja, żeby dało się go zabezpieczyć niezależnie | ADR 001, ADR 002       |
| Publiczny dostęp                                       | Aplikacja prywatna. Wystawienie na zewnątrz wymaga najpierw logowania                                                  | ADR 002                |
| Testy automatyczne                                     | Decyzja na MVP, weryfikacja ręczna i skryptami. Testy domeny po MVP                                                    | ADR 001, `CLAUDE.md`   |
| Wybór zamiennika                                       | Decyzja właściciela produktu: zamiennik to podpowiedź, nie zmiana planu, i nie wpływa na makro                         | lessons 2026-11-26     |
| Ogólna lista przepisów w aplikacji                     | Ekranem głównym jest plan dnia. Przepisy wybiera się w kontekście posiłku                                              | ADR 005                |
| Losowanie przepisów do nowego dnia                     | Użytkownik woli puste posiłki i świadomy wybór                                                                         | ADR 005                |
| Data w adresie strony                                  | Wybór użytkownika: stan dnia poza adresem. Kosztem jest brak linku do konkretnego dnia                                 | ADR 005                |
| Cele makro (białko, tłuszcze, węgle)                   | Profil ma tylko cel kcal. Cele makro wymagałyby zmiany schematu                                                        | `tasks/todo.md` (P7)   |
| Wspólna wersja dla obu aplikacji, changelog z commitów | Web i admin zmieniają się niezależnie. Wpisy mają być po polsku i dla użytkownika (zob. sekcja 7, wersjonowanie)       | ADR 006                |
| Aktywność, nawodnienie, kroki                          | Poza zakresem Sano                                                                                                     | `docs/architecture.md` |

---

## 6. Słownik pojęć biznesowych

| Pojęcie                   | Znaczenie                                                                                                                                                                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Profil**                | Osoba planująca posiłki, bez hasła: nazwa, dzienny cel kcal i szablon posiłków. Wybrany profil aplikacja pamięta w przeglądarce.                                                                                                                          |
| **Cel kcal**              | Dzienna liczba kalorii profilu (800–6000). Podsumowanie dnia porównuje z nim spożyte i zaplanowane kcal.                                                                                                                                                  |
| **Szablon posiłków**      | Stały układ dnia profilu: 1–8 posiłków w kolejności, każdy z nazwą, porą i grupą przepisów. Z niego powstaje nowy dzień.                                                                                                                                  |
| **Posiłek**               | Pozycja w planie dnia: kopia nazwy, pory i grupy z szablonu, wybrany przepis (albo pusty) i stan. Zawsze 1 porcja przepisu, bez licznika porcji.                                                                                                          |
| **Pora posiłku**          | Konkretna godzina, przedział od–do albo „dowolna pora dnia”.                                                                                                                                                                                              |
| **Plan dnia**             | Posiłki jednego profilu na jedną datę. Zapisuje się dopiero przy pierwszej zmianie, wcześniej to podgląd z szablonu.                                                                                                                                      |
| **Tydzień**               | Pasek pon–nd na ekranie głównym z zaplanowanymi kcal pod każdym dniem. Służy do wyboru dnia.                                                                                                                                                              |
| **Przepis**               | Nazwa, czasy, bazowa liczba porcji, składniki z gramaturą, kroki, wskazówki i co najmniej jedna grupa.                                                                                                                                                    |
| **Grupa przepisów**       | Etykieta, np. „Śniadania” albo „Do 450 kcal”. Przepis może mieć kilka grup. Posiłek w szablonie wskazuje jedną.                                                                                                                                           |
| **Składnik / produkt**    | Produkt to pozycja katalogu z makro na 100 g. Składnik to produkt w przepisie z ilością w gramach.                                                                                                                                                        |
| **Miara domowa**          | Sztuka, łyżka, szklanka. Nazwa pochodzi ze słownika, waga jest przy produkcie (łyżka mąki to nie łyżka oleju). Służy tylko do prezentacji.                                                                                                                |
| **Zamiennik**             | Alternatywny produkt dla składnika, z własną gramaturą dobraną do podobnych kcal. Tylko podgląd, nie wchodzi do makro.                                                                                                                                    |
| **Porcja**                | Jednostka przeliczenia. Przepis ma porcje bazowe (na ekranie przepisu jako „Zalecana liczba porcji”, gdy jest ich więcej niż 1). Na ekranie przepisu użytkownik wybiera 1–20 porcji, żeby wiedzieć, ile przygotować; w planie posiłek to zawsze 1 porcja. |
| **Makroskładniki**        | Kalorie, białko, tłuszcze i węglowodany. Na ekranie przepisu na porcję, przy składnikach na 100 g.                                                                                                                                                        |
| **Szkic**                 | Status produktu lub przepisu w przygotowaniu: edytowalny, niewidoczny dla użytkownika, jedyny, który można usunąć.                                                                                                                                        |
| **Opublikowany**          | Dostępny: produkt do przepisów, przepis w aplikacji. Opublikowanego produktu nie da się edytować, przepis tak.                                                                                                                                            |
| **Archiwalny**            | Wycofany: tylko do odczytu, niedostępny dla nowych przepisów i wyborów, ale zostaje tam, gdzie już był.                                                                                                                                                   |
| **Stan posiłku**          | Zaplanowany, zjedzony albo pominięty, ustawiany przyciskami z cofnięciem. „Spożyte” liczą się tylko ze zjedzonych, „zaplanowane” ze wszystkich poza pominiętymi.                                                                                          |
| **Spożyte / zaplanowane** | Dwie sumy w podsumowaniu dnia. Spożyte (główna liczba) na tle celu, zaplanowane z komunikatem: zostało do celu, plan osiąga cel albo ponad cel.                                                                                                           |
| **Ustawienia aplikacji**  | Wartości zmieniane przez admina w panelu: próg ostrzeżenia kcal produktu (domyślnie 15%) i zamiennika (domyślnie 10%).                                                                                                                                    |

---

## 7. Kluczowe reguły biznesowe

### Katalog produktów

| Reguła                                                                                                                                                                                            | Dlaczego biznes tego chce                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wartości odżywcze zawsze na 100 g. Kcal do 900, każde makro i suma makro do 100 g (`docs/architecture.md`, `packages/domain/src/catalog/product.ts`)                                              | Wartości fizycznie niemożliwe od razu zdradzają błąd we wpisie                                                                                                                                                                           |
| Ostrzeżenie (nie blokada), gdy kcal odbiegają od wyliczonych z makro (4/4/9 kcal na gram) o więcej niż próg, różnice poniżej 10 kcal pomijane (`packages/domain/src/catalog/kcal-consistency.ts`) | Etykiety bywają zaokrąglone, a błonnik zaniża wynik. Blokada zatrzymałaby poprawne dane, ostrzeżenie łapie literówki. Pokazuje się na żywo pod polami; wartości ponad limity zapisu nie dostają ostrzeżenia, bo wtedy i tak odmówi zapis |
| Cykl życia tylko do przodu: szkic → opublikowany → archiwalny (`docs/architecture.md`, decyzja 2026-11-27)                                                                                        | Historia się nie zmienia, a stan produktu jest zawsze jednoznaczny                                                                                                                                                                       |
| Opublikowanego produktu nie edytujemy. Poprawka to nowy produkt i archiwizacja starego (`product.ts`: „Nie można edytować produktu…: nie jest szkicem”)                                           | Produkt jest budulcem wielu przepisów i planów. Cicha zmiana makro przestawiłaby liczby w miejscach, których admin nie widzi                                                                                                             |
| Archiwalny produkt zostaje w istniejących przepisach, ale nie trafia do nowych (`packages/domain/src/recipes/recipe-products.ts`)                                                                 | Wycofanie produktu nie może psuć gotowych przepisów                                                                                                                                                                                      |
| Nazwy miar ze słownika, nie wolny tekst. Usunąć można tylko nieużywaną (lessons 2026-11-30)                                                                                                       | Wolny tekst daje „łyżka”, „Łyżka” i „lyzka” jako trzy różne miary                                                                                                                                                                        |
| Każda miara najwyżej raz na produkt, waga > 0 (`product.ts`)                                                                                                                                      | Jednoznaczne przeliczenie gramów na miarę                                                                                                                                                                                                |

### Przepisy

| Reguła                                                                                                                                                                         | Dlaczego biznes tego chce                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Gramy są źródłem prawdy. Miara domowa tylko do wyświetlania, gramy w nawiasie zawsze (`docs/architecture.md#przeliczanie-porcji`)                                              | Kalorie da się policzyć tylko z gramów. „Łyżka” to przybliżenie dla wygody w kuchni                                        |
| Przeliczenie: gramy × porcje / porcje bazowe. Zaokrąglamy tylko przy wyświetlaniu (`docs/architecture.md`)                                                                     | Brak kumulacji błędów zaokrągleń przy sumowaniu dnia                                                                       |
| Zamienniki tylko do podglądu, przeliczane jak składniki, nie wchodzą do makro (lessons 2026-11-26, `CLAUDE.md`)                                                                | Plan ma jedną, jednoznaczną wartość kcal. Zamiennik to podpowiedź, a jego gramatura jest dobrana tak, by kcal były podobne |
| Ostrzeżenie, gdy kcal zamiennika odbiegają od składnika o więcej niż próg (domyślnie 10%), różnice poniżej 10 kcal pomijane (`packages/domain/src/recipes/substitute-kcal.ts`) | Zamiennik ma być naprawdę wymienny kalorycznie. Procent przy małych ilościach nic nie mówi                                 |
| Zamiennik inny niż jego składnik i najwyżej raz przy nim; produkt najwyżej raz jako składnik (`recipe.ts`)                                                                     | Brak sprzecznych i zdublowanych wpisów                                                                                     |
| Przepis ma co najmniej jedną grupę, może mieć kilka (lessons 2026-11-30)                                                                                                       | Grupy to etykiety (posiłek, przedział kalorii), przepis pasuje do kilku                                                    |
| Publikacja wymaga składnika, kroku i samych opublikowanych produktów („Dodaj co najmniej jeden składnik”, „Wymień archiwalny produkt…”, `recipe.ts`)                           | Użytkownik nie dostanie niepełnego przepisu ani przepisu na wycofanym produkcie                                            |
| Opublikowany przepis można edytować, ale musi zostać kompletny (`docs/architecture.md`, `todo.md` pyt. 1)                                                                      | Poprawki w treści są częste, a przepis nie jest budulcem innych danych jak produkt                                         |
| Szkic niewidoczny w aplikacji, archiwalny poza listami, ale otwiera się pod adresem (`docs/architecture.md`)                                                                   | Stare plany dni nadal linkują do przepisu                                                                                  |
| Porcje 1–20, czasy 0–1440 min, czas łączny ≥ czas przygotowania (`recipe.ts`, `servings.ts`)                                                                                   | Sensowne granice dla kuchni domowej                                                                                        |
| Zapis ze starej karty przeglądarki odrzucony: „zmienił się w międzyczasie” (`docs/architecture.md`)                                                                            | Dwie osoby edytujące naraz nie nadpiszą sobie zmian po cichu                                                               |

### Planowanie

| Reguła                                                                                                                                                                                                                             | Dlaczego biznes tego chce                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Przepis wybierany tylko z grupy posiłku, bez przełączania grup. Reguła w domenie (`day-plan.ts`: „…nie należy do grupy posiłku”, lessons 2026-12-02)                                                                               | Grupa w szablonie to decyzja użytkownika, co je w danym posiłku. Reguła w domenie, bo formularz da się obejść                                 |
| Wybrać można tylko opublikowany przepis (`day-plan.ts`)                                                                                                                                                                            | Szkice i archiwum nie trafiają do nowych planów                                                                                               |
| Przepis, który już jest w posiłku, zostaje, nawet gdy później wypadnie z grupy albo zostanie zarchiwizowany (`day-plan.ts`)                                                                                                        | Zmiany w katalogu nie psują zapisanych dni                                                                                                    |
| Nowy dzień powstaje z szablonu przy pierwszej zmianie. Sam podgląd niczego nie zapisuje (ADR 005)                                                                                                                                  | Brak pustych dni w bazie, a dzień zawsze wygląda jak szablon, dopóki go nie ruszysz                                                           |
| Posiłki dnia mają kopię nazwy, pory i grupy. Zmiana szablonu nie przepisuje zapisanych dni (ADR 005)                                                                                                                               | Zmiana nawyków od jutra nie zmienia historii                                                                                                  |
| Posiłek w planie to zawsze 1 porcja przepisu. Liczba porcji jest tylko na ekranie przepisu i niczego nie zapisuje (lessons 2026-12-02, ADR 005 pkt 6, `docs/architecture.md` MealSlot)                                             | Użytkownik planuje to, co sam zje. Gotowanie dla kilku osób to osobna sprawa i nie może zawyżać jego makro                                    |
| 1–8 posiłków dziennie, cel kcal 800–6000 (`profile.ts`)                                                                                                                                                                            | Granice sensowne dla planu dnia                                                                                                               |
| „Dziś” liczone w strefie Europe/Warsaw, nie z zegara serwera (ADR 005)                                                                                                                                                             | Serwer w kontenerze ma zwykle UTC, a po północy aplikacja nie może pokazywać wczoraj                                                          |
| Wybrany dzień obowiązuje tylko w dniu wyboru, potem aplikacja wraca do „dziś” (ADR 005)                                                                                                                                            | Na telefonie sesja żyje tygodniami, a następnego ranka użytkownik chce zobaczyć dzisiejszy plan                                               |
| Zmiana planu trafia w dzień i profil widoczne na ekranie (ADR 005)                                                                                                                                                                 | Nieaktualna karta przeglądarki nie zmieni innego dnia ani profilu                                                                             |
| Usunięcie grupy blokowane, gdy używa jej szablon profilu. W zapisanym dniu grupa jest tylko odpinana (ADR 005)                                                                                                                     | Szablon musi mieć działającą grupę, a historia nie blokuje porządków w słowniku                                                               |
| Zjedzony tylko z wybranym przepisem i tylko dziś albo wstecz („Posiłek z przyszłego dnia nie może być jeszcze zjedzony”). Pominięty zawsze. Cofnięcie zawsze, można też wprost zjedzony ↔ pominięty (`day-plan.ts`, ADR 005 pkt 7) | „Spożyte” muszą mieć kcal, a jedzenie z przyszłości to błąd. Pominąć można z wyprzedzeniem                                                    |
| Wybór przepisu dla pominiętego posiłku przywraca go do planu, zjedzony zostaje zjedzony (`day-plan.ts`, ADR 005 pkt 7)                                                                                                             | Wybór przepisu oznacza, że posiłek jednak będzie. Zmiana przepisu w zjedzonym to korekta tego, co faktycznie zjedzono                         |
| „Spożyte” to suma zjedzonych, „zaplanowane” to wszystko poza pominiętymi, także zjedzone. Cel osiągnięty, gdy różnica po zaokrągleniu do pełnych kcal wynosi 0 (ADR 005 pkt 7, `packages/domain/src/meal-planning/kcal-goal.ts`)   | Pominięty posiłek nie zawyża planu. Ekran nie pokaże „2000 kcal” i jednocześnie „zostało 1 kcal”                                              |
| Zmiana stanu z nieaktualnej karty przeglądarki odrzucona: „Stan posiłku zmienił się w innej karcie. Odśwież stronę.” (ADR 005, `packages/core/src/application/meal-planning/day-plan.ts`)                                          | Klik w starej karcie nie cofnie po cichu zmiany, którą ktoś zrobił gdzie indziej. Dwuklik niczego nie psuje, bo przycisk wysyła stan docelowy |
| Zjedzony posiłek bez przepisu (przepis usunięty) aplikacja traktuje jak zaplanowany (ADR 005)                                                                                                                                      | Jeden zły wpis nie blokuje zmian w całym dniu                                                                                                 |

### Wersjonowanie i wydania

| Reguła                                                                                                                                                                                                                                                                                                    | Dlaczego                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Wersję (SemVer) i `CHANGELOG.md` mają tylko aplikacje `web` i `admin`, każda własne. Pakiety wspólne (core, domain, db, ui) nie mają wersji (ADR 006)                                                                                                                                                     | Użytkownika obchodzi, czy zmieniła się aplikacja, a nie biblioteka w środku |
| Zmiana widoczna dla użytkownika dostaje wpis (changeset) z jednym zdaniem po polsku, w tym samym commicie co zmiana. Zmiana w pakiecie wspólnym dostaje wpis dla aplikacji, na które wpływa (`docs/conventions.md#wersje-i-changelog`, `CLAUDE.md` Workflow pkt 7)                                        | Changelog opisuje efekt dla użytkownika, a nie szczegóły kodu               |
| Poziomy do 1.0: `minor` to nowa funkcja, `patch` to poprawka lub drobna zmiana wyglądu, refaktor bez zmiany zachowania bez wpisu. `major` nie używamy (`docs/conventions.md`)                                                                                                                             | Do pierwszego „stabilnego” wydania nie obiecujemy zgodności wstecz          |
| Start od `0.1.0` i wpis „stan wyjściowy MVP” (`apps/web/CHANGELOG.md`, `apps/admin/CHANGELOG.md`)                                                                                                                                                                                                         | Historia zaczyna się od tego, co już działa                                 |
| Wydanie to osobny krok: podbicie wersji i changelogu, commit, tagi `@sano/web@X.Y.Z` i `@sano/admin@X.Y.Z` (ADR 006)                                                                                                                                                                                      | Wersja zmienia się tylko przy świadomym wydaniu, nie przy każdym commicie   |
| Wersja jest widoczna w aplikacji (admin: górny pasek, web: dół `/profil`) i w etykiecie obrazu Dockera, wpisywanej przez `pnpm docker:up`. Przy zwykłym `docker compose up --build` etykieta ma wartość `unknown`, a niezgodność wersji z `package.json` przerywa build (ADR 006, `scripts/docker-up.sh`) | Z ekranu i z serwera da się sprawdzić, co działa                            |

---

---

## 8. Decyzje produktowe i kompromisy

| #   | Decyzja                                                                                                   | Alternatywa                                                            | Dlaczego tak                                                                                                                                                                                                                                           | Koszt                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Profile bez logowania, wybór w przeglądarce (ADR 005)                                                     | Konta z hasłem                                                         | Zaufani domownicy w VPN. Konta to hasła, sesje, reset hasła bez zysku                                                                                                                                                                                  | Każdy w VPN może wejść w cudzy profil i zmienić plan                                                                                                 |
| 2   | Planowanie tygodnia z wyborem dnia zamiast „zawsze dziś” (lessons 2026-12-02, ADR 005 zmiana 2026-12-02)  | Najpierw tylko dziś, wybór dnia później                                | Referencja pokazuje pasek tygodnia, a ludzie planują z wyprzedzeniem                                                                                                                                                                                   | Przeróbka już zbudowanej części: zmiana use case'ów w trakcie domknięcia                                                                             |
| 3   | Grupy jako etykiety, wiele na przepis, bez kolejności (lessons 2026-11-30)                                | Jedna kategoria na przepis z ręczną kolejnością                        | Grupa to też przedział kalorii, przepis pasuje do kilku                                                                                                                                                                                                | Cofnięta pierwsza wersja, dwie migracje w historii                                                                                                   |
| 4   | Wybór przepisu tylko z grupy posiłku (lessons 2026-12-02)                                                 | Start od grupy posiłku z możliwością przełączenia                      | Szablon wyraża decyzję użytkownika, przełącznik ją obchodził                                                                                                                                                                                           | Mniej swobody: żeby zjeść coś innego, trzeba zmienić szablon                                                                                         |
| 5   | Zamienniki tylko do podglądu (lessons 2026-11-26)                                                         | Wybór zamiennika w planie z przeliczeniem makro                        | Jedna wartość kcal planu, prostszy model i ekran                                                                                                                                                                                                       | Plan nie pokazuje, co użytkownik zjadł, jeśli użył zamiennika                                                                                        |
| 6   | Opublikowany produkt zamrożony, cykl tylko do przodu (`docs/architecture.md`, 2026-11-27)                 | Swobodna edycja produktów                                              | Poprawka produktu nie zmienia po cichu makro w wielu przepisach                                                                                                                                                                                        | Poprawka literówki wymaga nowego produktu. Masowa podmiana w przepisach dopiero planowana                                                            |
| 7   | Opublikowany przepis edytowalny, a plan wskazuje przepis, nie kopię (ADR 005)                             | Zamrożenie przepisu albo kopia w planie                                | Poprawki treści przepisów są częste                                                                                                                                                                                                                    | Poprawka przepisu zmienia kcal w zapisanych dniach, także przeszłych                                                                                 |
| 8   | Makro i ostrzeżenia w formularzach admina na żywo (lessons 2026-11-30, produkt: commit 15bbfe8)           | Liczenie po zapisie                                                    | Przy „po zapisie” kalorie stały w miejscu i wyglądało to na błąd. W formularzu produktu ostrzeżenie stoi pod polami i nie ma w nim linku do Ustawień, bo przejście na inną stronę gubiłoby niezapisane pola (link jest tylko przy zapisanym produkcie) | Logika reguł musi działać też w przeglądarce (to samo źródło, bez duplikacji). Linki wychodzące z formularzy to znany dług w `tasks/todo.md`         |
| 9   | Posiłek w planie to zawsze 1 porcja, porcje tylko na ekranie przepisu (lessons 2026-12-02, ADR 005 pkt 6) | Licznik porcji przy każdym posiłku, makro dnia na N porcji             | Użytkownik planuje to, co sam zje, a na więcej osób gotuje osobno                                                                                                                                                                                      | Usunięta kolumna w bazie: zapisane dni, także przeszłe „spożyte”, liczą się od teraz z 1 porcji. Przed migracją na serwerze trzeba zrobić kopię bazy |
| 10  | MVP bez testów automatycznych, za to ręczne skrypty weryfikacji (ADR 001)                                 | Testy od początku                                                      | Szybsze dojście do działającego produktu dla małej grupy                                                                                                                                                                                               | Regresje łapane ręcznie. Testy domeny w kolejce po MVP                                                                                               |
| 11  | Osobna wersja i changelog dla web i admina, wpisy ręcznie po polsku przez Changesets (ADR 006)            | Changelog z commitów (git-cliff), release-please, jedna wspólna wersja | Commity są po angielsku i często bez informacji, której aplikacji dotyczą. Release-please wymaga GitHuba, a repo jest lokalne. Wspólny numer nie mówiłby, czy dana aplikacja się zmieniła                                                              | Dyscyplina: o wpisie łatwo zapomnieć (`pnpm release:status` tylko przypomina). Domyślny format ma angielskie nagłówki i skrót commita                |

---

## 9. Wdrożenie z perspektywy biznesu

- **Gdzie działa:** na własnym serwerze w sieci domowej, wszystko w kontenerach (baza, aplikacja użytkownika, panel admina). Bez chmury (ADR 002).
- **Kto ma dostęp:** tylko osoby podłączone do VPN. Aplikacja użytkownika i panel admina to osobne adresy (porty 7410 i 7411).
- **Ryzyko:**
  - brak logowania jest akceptowalny tylko dzięki VPN. Kto ma VPN, ma też panel admina (ADR 002);
  - backup bazy: ustalony codzienny zrzut na osobny dysk, ale jeszcze niewdrożony (ADR 002);
  - zmiany modelu danych mogą przeliczać historię: usunięcie porcji z planu przeliczyło zapisane dni na 1 porcję, dlatego przed migracją na serwerze z prawdziwymi planami trzeba zrobić kopię bazy (ADR 005, Konsekwencje);
  - instalacja jako aplikacja na telefonie (PWA) wymaga HTTPS, którego jeszcze nie ma (ADR 002);
  - dane trwałe to dziś tylko baza (jeden wolumen na dane Postgresa). Miejsce na zdjęcia przepisów dojdzie razem z uploadem (planowane, ADR 002, `docs/architecture.md`).
- **Wersje:** każda aplikacja ma własną wersję, widoczną w aplikacji i w etykiecie obrazu, więc wiadomo, co jest wdrożone. Całość uruchamia się przez `pnpm docker:up`. Zwykłe `docker compose up --build` działa, ale obraz dostaje etykietę `unknown` (ADR 006).
- **Koszty:** brak opłat za hosting. Koszt to sprzęt i utrzymanie po stronie właściciela. Brak integracji zewnętrznych (`docs/architecture.md`).
- **Konsekwencja:** wyjście poza dom (np. dla klientów) wymaga najpierw logowania, HTTPS i backupów.

---

## 10. Kierunki rozwoju

Z `tasks/todo.md` i dokumentów. Ocena wartości to moja propozycja.

| Kierunek                                                                                                                      | Stan                                             | Wartość dla użytkownika                                   |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------- |
| PWA z HTTPS w VPN (planowane)                                                                                                 | Planowane, dziś brak manifestu i service workera | Średnia: ikona na ekranie telefonu, warunek trybu offline |
| Tryb offline dla zapisanego tygodnia z synchronizacją (planowane)                                                             | Zakres do ustalenia, potrzebny ADR               | Wysoka w kuchni i sklepie ze słabym zasięgiem             |
| Lista zakupów z planu (planowane, po MVP)                                                                                     | Planowane                                        | Wysoka: zakupy na tydzień wprost z planu                  |
| Zdjęcie potrawy (planowane)                                                                                                   | Pole w danych jest, upload i wolumen nie         | Średnia: łatwiejszy wybór przepisu                        |
| Masowa podmiana archiwalnego produktu w przepisach (planowane)                                                                | Planowane                                        | Dla admina wysoka przy rosnącym katalogu                  |
| Własny generator changelogu bez skrótu commita i z polskimi nagłówkami (planowane, tylko jeśli zacznie przeszkadzać, ADR 006) | Odroczone                                        | Niska: kosmetyka wpisów                                   |
| Testy automatyczne domeny (planowane, po MVP)                                                                                 | Planowane                                        | Pośrednia: mniej błędów w przeliczeniach                  |
| Logowanie i konta (planowane, bez terminu)                                                                                    | Osobna decyzja, profil może stać się kontem      | Warunek udostępnienia poza dom                            |
| Ulubione, notatka i ocena przepisu (planowane, „później”)                                                                     | Wpisane w model jako dane użytkownika na później | Średnia: personalizacja wyboru                            |
| Unikalność nazwy profilu bez względu na wielkość liter (planowane)                                                            | Dług po review                                   | Niska                                                     |
| Usuwanie profilu razem z jego planami, z potwierdzeniem (planowane, po MVP)                                                   | Planowane                                        | Niska: porządek po domowniku, który przestał korzystać    |
| Oznaczenie na liście przepisów z zamiennikiem odbiegającym kalorycznie (planowane, po MVP)                                    | Planowane                                        | Dla admina średnia: łatwiej znaleźć przepisy do poprawy   |

---

## 11. Jak to opowiedzieć na rozmowie

### Wersja 2-minutowa (szkic)

> Sano to aplikacja do planowania posiłków, którą zbudowałem dla domu. Problem był prosty: kiedy pilnujesz kalorii, każdy przepis trzeba przeliczać na liczbę porcji, zamieniać łyżki na gramy i sumować dzień. Robiłem to w głowie albo w arkuszu.
>
> W Sano każdy domownik ma profil z celem kalorii i szablonem dnia, np. śniadanie 7–9 z grupy „Śniadania”, obiad 13–15, przekąska, kolacja. Na ekranie głównym widzi tydzień, wybiera dzień i do każdego posiłku wybiera przepis z grupy tego posiłku. Każdy posiłek w planie to jedna porcja, więc aplikacja od razu liczy makro dnia. W ciągu dnia oznaczam posiłki jako zjedzone albo pominięte, a podsumowanie pokazuje spożyte kalorie na tle celu i to, ile jeszcze zaplanowano. Kiedy gotuję dla kilku osób, na ekranie przepisu ustawiam liczbę porcji i dostaję gramy oraz miary domowe do odważenia.
>
> Druga część to panel do wprowadzania treści: produkty z makro na 100 g, przepisy ze składnikami i zamiennikami. Zadbałem o jakość danych. Gramy są jedynym źródłem prawdy, opublikowanego produktu nie da się edytować, a jeśli kalorie nie zgadzają się z makro, admin dostaje ostrzeżenie. Zamienniki są tylko podpowiedzią, więc plan zawsze ma jedną wartość kalorii.
>
> Świadomie odciąłem rzeczy, które nie dawały wartości dla domowników: logowanie (dostęp jest przez VPN), ogólną listę przepisów, losowanie posiłków. Inspirowałem się przepływem z aplikacji Respo, ale bez kopiowania wyglądu i treści. Każda aplikacja ma własną wersję i changelog po polsku, więc wiadomo, co działa na serwerze. Decyzje zapisuję w ADR-ach, a korekty po rozmowach z „właścicielem produktu” w pliku lekcji. Dalej są instalacja na telefonie z trybem offline i lista zakupów z planu.

### Historia 1: zmiana modelu grup przepisów (STAR)

- **Sytuacja:** przepisy miały trafiać do grup, z których użytkownik wybiera posiłek. Model grup był niejasny.
- **Zadanie:** zaprojektować grupy w bazie i w panelu admina.
- **Działanie:** założyłem grupy jak kategorie w menu: jedna na przepis, z ręczną kolejnością. Po zobaczeniu ekranu właściciel produktu wskazał, że grupa to też np. „Do 450 kcal”, więc przepis pasuje do kilku, a kolejność nie ma znaczenia. Przebudowałem model na etykiety (wiele na przepis, sortowanie po nazwie) i zapisałem regułę: przy niejasnym modelu najpierw poproś o przykład.
- **Rezultat:** grupy działają jako etykiety, a później stały się podstawą szablonu posiłków. Koszt: cofnięta wersja i dodatkowa migracja. (lessons 2026-11-30, `docs/architecture.md` RecipeGroup)

### Historia 2: planowanie tygodnia zamiast dnia (STAR)

- **Sytuacja:** pierwsza część planu posiłków zakładała, że użytkownik widzi zawsze tylko dziś, a wybór dnia przyjdzie później.
- **Zadanie:** dostarczyć plan dnia z profilem, szablonem i wyborem przepisu.
- **Działanie:** w trakcie domykania użytkownik zwrócił uwagę, że referencja ma pasek tygodnia i że ludzie planują z wyprzedzeniem. Zmieniłem zakres przed zamknięciem zadania: tydzień pon–nd z kcal pod dniami, kalendarz z dowolną datą, edytowalne przeszłe dni. Przy okazji wyszły nowe przypadki: telefon trzyma sesję tygodniami, więc wybrany dzień wygasa następnego dnia, a „dziś” liczę w polskiej strefie czasu.
- **Rezultat:** planowanie tygodnia jest ekranem głównym. Lekcja: nie upraszczać zakresu wbrew temu, co pokazuje referencja. (lessons 2026-12-02, ADR 005 pkt 4)

### Historia 3: makro i ostrzeżenia kcal na żywo (STAR)

- **Sytuacja:** w formularzu przepisu admin dodaje składniki i zamienniki. Zaproponowałem liczenie makro i ostrzeżeń po zapisie, bo było prostsze, i dostałem zgodę.
- **Zadanie:** dać adminowi informację zwrotną o kaloriach przepisu i zamienników.
- **Działanie:** przy testach okazało się, że po dodaniu składnika kalorie stoją w miejscu i to wygląda na błąd. Przeszedłem na liczenie na żywo, z tych samych reguł co reszta systemu, bez kopiowania logiki do formularza.
- **Rezultat:** admin widzi makro na porcję i ostrzeżenia od razu. Lekcja: zgoda na skrót, którego użytkownik nie przetestował, nie jest prawdziwą decyzją. Przy wyborze „po zapisie” albo „na żywo” domyślnie „na żywo”. Tę samą zasadę zastosowałem później do ostrzeżenia kcal w formularzu produktu (wcześniej było dopiero po zapisie). (lessons 2026-11-30, commit 15bbfe8, `docs/architecture.md#przeliczanie-porcji`)

### Historia 4 (dodatkowa): osobne wersje web i admina (STAR)

- **Sytuacja:** dwie aplikacje wdrażane jako osobne obrazy, ale nie było wiadomo, która wersja działa na serwerze ani co się w niej zmieniło. Numer w `package.json` stał na `0.1.0` i nic go nie używało.
- **Zadanie:** dać każdej aplikacji własną wersję i changelog zrozumiały dla użytkownika, widoczne w aplikacji i na serwerze.
- **Działanie:** porównałem trzy podejścia: changelog z commitów, release-please, jedna wspólna wersja. Wybrałem Changesets: ręczny wpis po polsku przy zmianie widocznej dla użytkownika, wersje tylko dla aplikacji. Dodałem numer wersji w interfejsie i etykietę obrazu Dockera oraz zasady w konwencjach (ADR 006).
- **Rezultat:** każda aplikacja startuje od `0.1.0` z wpisem „stan wyjściowy MVP”. Koszt: trzeba pamiętać o wpisie, a `release:status` tylko przypomina i ma znane luki (ADR 006, Konsekwencje).

---

## 12. Pytania rekrutera z odpowiedziami

1. **Kto jest użytkownikiem?**
   Domownicy, którzy planują posiłki pod cel kalorii, każdy z własnym profilem. Druga rola to administrator treści, który wprowadza produkty i przepisy w panelu.

2. **Jaki problem rozwiązujesz?**
   Ręczne przeliczanie przepisów na porcje, zamianę miar domowych na gramy i sumowanie kalorii dnia względem celu.

3. **Czym to się różni od Respo albo innych aplikacji?**
   Przepływ jest podobny, ale to prywatna aplikacja na własnej bazie przepisów. Inaczej rozwiązane: grupy jako etykiety, wybór tylko z grupy posiłku, zamienniki bez wyboru, kontrola jakości danych w katalogu. Nie kopiuję wyglądu ani treści.

4. **Jak priorytetyzowałeś zakres MVP?**
   Najpierw to, bez czego nie ma wartości: katalog z poprawnymi danymi, przepisy, przeliczanie porcji, plan dnia. Wycinałem to, co dla domowników w VPN nie daje wartości: logowanie, publiczny dostęp, losowanie, ogólną listę przepisów. Plan dnia podzieliłem na część A (plan i wybór) i B (zjedzony / pominięty, podsumowanie), obie działają.

5. **Dlaczego bez logowania?**
   Dostęp jest tylko przez VPN dla zaufanych osób. Konta to hasła i reset hasła bez zysku dla nich. Koszt znam: każdy może wejść w cudzy profil. Logowanie jest warunkiem wyjścia poza dom.

6. **Jak mierzyłbyś sukces?** (odpowiedź zaakceptowana 2026-12-02; w repo nie ma metryk ani analityki)
   Odsetek dni tygodnia z zaplanowanymi wszystkimi posiłkami, odsetek posiłków oznaczonych jako zjedzone lub pominięte (dane są w planie dnia od 2026-12-02), liczba dni, w których spożyte kcal mieszczą się w np. ±10% celu, oraz liczba opublikowanych przepisów na grupę.

7. **Jak dbasz o jakość danych?**
   Gramy jako źródło prawdy, limity fizyczne na 100 g, ostrzeżenie o niespójnych kaloriach, zamrożenie opublikowanych produktów, słowniki zamiast wolnego tekstu, publikacja przepisu tylko gdy jest kompletny.

8. **Dlaczego zamienników nie da się wybrać?**
   To decyzja właściciela produktu. Plan ma mieć jedną wartość kalorii, a zamiennik ma dobraną gramaturę do podobnych kcal, więc różnica jest mała. Koszt: plan nie wie, że użyto zamiennika.

9. **Co byś zrobił inaczej?**
   Wcześniej pytałbym o przykłady przy niejasnym modelu (grupy) i nie upraszczałbym zakresu wbrew referencji (tydzień). Wcześniej zapytałbym też, do czego służą porcje: najpierw licznik porcji był przy każdym posiłku w planie i liczył makro dnia na N porcji, a użytkownik planuje tylko to, co sam zje. Skończyło się usunięciem porcji z planu i migracją, która przeliczyła zapisane dni (lessons 2026-12-02). Pierwsze testy domeny dodałbym wcześniej, bo przeliczenia to najwrażliwsze miejsce.

10. **Jak zbierałeś wymagania?**
    Z referencji ekranów i przez pytania do właściciela produktu przed każdym zadaniem: propozycje z domyślną odpowiedzią, akceptacja, a korekty zapisuję jako reguły w pliku lekcji.

11. **Jak dokumentujesz decyzje?**
    ADR-y dla decyzji architektonicznych i produktowych (np. profile bez logowania), plik lekcji dla korekt użytkownika, opis modelu domeny w architekturze. Stała kolejność po każdej funkcji: zmiany (z changesetem, gdy zmiana jest widoczna dla użytkownika, pkt 7) → przegląd kodu (pkt 8) → aktualizacja opisów biznesowego i funkcjonalnego. Funkcja nie jest skończona bez aktualnych opisów, a opisów nie aktualizuję przed przeglądem, bo poprawki z przeglądu zmieniają kod (`CLAUDE.md` Workflow pkt 9, lessons 2026-12-02). Dokumentację porównuję z kodem i to, czego jeszcze nie ma, oznaczam jako planowane.

12. **Co się dzieje, gdy admin zmieni przepis, który ktoś ma w planie?**
    Plan wskazuje przepis, więc kcal w zapisanych dniach się zmienią, także „spożyte” w przeszłych dniach. Archiwalny przepis zostaje w planie, ale nie da się go wybrać na nowo. To świadomy kompromis na MVP.

13. **Jakie widzisz ryzyka?**
    Bezpieczeństwo zależy tylko od VPN, backup bazy ustalony, ale jeszcze niewdrożony, zmiany modelu mogą przeliczać historię (usunięcie porcji z planu), brak testów automatycznych, brak HTTPS blokuje instalację na telefonie.

14. **Co dalej?**
    PWA i tryb offline dla tygodnia, lista zakupów z planu, zdjęcia potraw. Dla admina masowa podmiana archiwalnych produktów.

15. **Jak to by się skalowało na więcej użytkowników?**
    Model profilu da się zamienić na konto. Przed wyjściem poza dom potrzebne są logowanie, HTTPS, backup i rozdzielenie ról. Panel admina jest osobną aplikacją, więc można go zabezpieczyć niezależnie.

16. **Skąd wiadomo, jaka wersja aplikacji działa na serwerze i co się zmieniło?**
    Każda aplikacja (web, admin) ma własny numer SemVer, widoczny w jej interfejsie i w etykiecie obrazu Dockera. Zmiany opisuję ręcznie po polsku w `CHANGELOG.md`, przez Changesets. Nie wybrałem changelogu z commitów, bo commity są po angielsku i nie mówią, której aplikacji dotyczą, ani release-please, bo wymaga GitHuba, a repo jest lokalne (ADR 006).

---

## 13. Ustalone odpowiedzi (dawniej otwarte pytania)

Rzeczy, których nie da się ustalić z repo. Propozycje odpowiedzi zaakceptował właściciel produktu (2026-12-02), więc można ich używać na rozmowie jako odpowiedzi.

| Pytanie                                                         | Odpowiedź                                                                                                                                                                     |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jaki jest model biznesowy?                                      | brak, to projekt prywatny dla domu. Gdyby wyjść na rynek: subskrypcja dla osób na diecie albo narzędzie dla dietetyków, którzy przygotowują bazę przepisów dla podopiecznych. |
| Jakie są metryki sukcesu?                                       | zob. pytanie 6 w sekcji 12. W kodzie nie ma żadnej analityki.                                                                                                                 |
| Kim jest „właściciel produktu” i kim administrator?             | w praktyce autor i domownicy. Repo mówi tylko o „użytkowniku” i „właścicielu produktu” w lekcjach.                                                                            |
| Ile osób faktycznie używa aplikacji i ile jest przepisów?       | kilka profili domowych. Seed ma jeden profil „Domowy” (cel 2000 kcal, 4 posiłki). Liczb z produkcji repo nie zna.                                                             |
| Skąd pochodzą wartości odżywcze produktów?                      | wpisywane ręcznie z etykiet albo tabel wartości odżywczych. Integracji zewnętrznych brak.                                                                                     |
| Kto odpowiada za backup i jak często?                           | codzienny zrzut bazy na osobny dysk. Zapisane w ADR 002 jako ustalone 2026-12-02, jeszcze niewdrożone.                                                                        |
| Czy aplikacja ma wspierać diety specjalne (np. bezglutenowa)?   | dziś tylko przez zamienniki i grupy. Brak oznaczeń alergenów w modelu.                                                                                                        |
| Co z prywatnością danych (plany jedzenia)?                      | dane zostają na domowym serwerze, bez zewnętrznych usług. Przy kontach potrzebne będą zasady RODO.                                                                            |
| Dlaczego Next.js i jeden stack? (pytanie techniczne, może paść) | ADR 001: jeden język i wspólne typy od bazy do UI, brak potrzeby osobnego API.                                                                                                |

---

## Co się zmieniło od ostatniej wersji

Poprzednia wersja: commit 6cc52b2. Od niej doszły commity b060135 (dokumentacja), 073011e, 024b5bf i 4023103 (stany posiłku, 1 porcja na posiłek, podsumowanie dnia).

- **Zjedzony / Pominięty działa w aplikacji** (ADR 005 pkt 7): przełączniki z cofnięciem, Zjedzony tylko z przepisem i tylko dziś albo wstecz, wybór przepisu dla pominiętego przywraca go do planu, zmiana z nieaktualnej karty kończy się „Odśwież stronę”. Część „W toku” w sekcji 5 usunięta, reguły w sekcji 7 bez dopisku „niezacommitowane” (sekcje 3, 4, 5, 6, 7, 10).
- **Posiłek w planie to zawsze 1 porcja** (lessons 2026-12-02, ADR 005 pkt 6, migracja usuwająca kolumnę porcji). Liczba porcji tylko na ekranie przepisu, do policzenia składników. Nowa decyzja nr 9 w sekcji 8 zastąpiła „ostrzeżenia zamiast blokad” (ta reguła zostaje w sekcji 7). Nowe ryzyko w sekcji 9: migracja przeliczyła zapisane dni (sekcje 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12).
- **Podsumowanie dnia**: spożyte kcal na tle celu, zaplanowane z komunikatem, tabela makro spożyte / zaplanowane (sekcje 3, 4, 5, 6, 7).
- **Karta posiłku**: zjedzone i pominięte zwinięte, akcje Zmień / Pomiń / Zjedzony w jednej linii (sekcje 3, 5).
- **Backup** w ADR 002 ustalony (codzienny zrzut na osobny dysk), jeszcze niewdrożony (sekcje 9, 12, 13).
- **Nowe pozycje w `tasks/todo.md`**: usuwanie profilu z planami, ostrzeżenie kcal produktu na żywo w adminie, oznaczanie przepisów z odbiegającym zamiennikiem (sekcja 10).

## Aktualizacja 2026-12-03 (wersjonowanie aplikacji)

Podstawa: commit 4023103 plus niezacommitowane zmiany (ADR 006).

- **Osobne wersje web i admina przez Changesets** (ADR 006): własny SemVer od `0.1.0`, własny `CHANGELOG.md` po polsku, wersja w interfejsie i w etykiecie obrazu Dockera. Nowa podsekcja „Wersjonowanie i wydania” w sekcji 7, decyzja nr 11 w sekcji 8, historia 4 w sekcji 11, pytanie 16 w sekcji 12, wiersze w sekcjach 4, 5, 9, 10 (rozwinięcie nagłówka „Stan na”).
- **Poprawione odwołanie do `CLAUDE.md`**: opisy to Workflow pkt 9 (było pkt 7), review to pkt 8, a pkt 7 to changeset przy zmianie widocznej dla użytkownika (pytanie 11, sekcja 12).
- Usunięta wzmianka, że wersjonowanie jest rozpoczęte i pominięte.

## Aktualizacja 2026-12-03 (ostrzeżenie kcal produktu na żywo)

Podstawa: commit 4023103 do 15bbfe8 (commity 39bd164 i pozostałe to poprawki dokumentacji i konfiguracji agentów, bez wpływu na produkt).

- **Ostrzeżenie „kalorie nie zgadzają się z makroskładnikami” na żywo w formularzu produktu** (nowy produkt i szkic), wcześniej dopiero po zapisie. Opublikowany i archiwalny produkt pokazuje je z zapisanych wartości, z linkiem do Ustawień. Podgląd nie ostrzega ponad limity zapisu. Zmiana minor dla admina (changeset). Ogłaszanie dla czytników ekranu, także dla ostrzeżenia zamiennika. Zmienione: sekcje 3, 4, 5, 7, 8 (decyzja 8), 10 (pozycja usunięta z planów), 11 (historia 3), 12 (pytanie 14).
- **Decyzje z 2026-12-03 w `tasks/todo.md`**: `ChangeMealState` zostaje z `ConflictError` (jedno zbędne ponowienie akceptowalne), a w przyszłym dniu główna liczba podsumowania zostaje „spożyte”. Bez zmian w opisie: pierwsza to szczegół implementacji, druga to świadome zostawienie obecnego zachowania (w przyszłym dniu „spożyte” to 0).

## Aktualizacja 2026-12-03 (listy wyboru Select i MultiSelect)

Podstawa: commity 15bbfe8 do 71eaffd (4cdb5a6 to tylko opisy).

- **Wpływ na produkt w tym commicie: żaden dla użytkownika (od 87a4abc to już nieaktualne, zob. następna aktualizacja).** Doszły dwa komponenty list wyboru (jedna pozycja i wiele pozycji) we wspólnej bibliotece wyglądu oraz robocza strona `/komponenty` w adminie, niepodlinkowana w nawigacji, do oglądania i sprawdzania ich (apps/admin, `tasks/ui-backlog.md`). W tym commicie formularze web i admina nadal używały natywnych list i checkboxów; od 87a4abc formularz przepisu w adminie używa MultiSelect, a od 8c30b83 pozostałe formularze (profil, miara w produkcie, filtry) też używają nowych list, więc natywnych już nie ma.
- **Po co (cel zapisany w `tasks/ui-backlog.md`)**: jednolity wygląd list w stylu „Zeszytu w kratkę”, wygodniejszy wybór na dotyku i dostępność z klawiatury i czytnika ekranu. Planowana podmiana: lista pory i grupy w profilu (web), filtry przepisów i produktów oraz wybór grup przepisu w formularzu przepisu (admin, checkboxy grup zastąpi lista wielokrotnego wyboru). Wszystko to (planowane w tamtym dniu; wykonane do 8c30b83), bez zmiany reguł biznesowych.
- **Do powiedzenia na rozmowie**: to inwestycja w spójność i dostępność interfejsu, a nie nowa funkcja. Zakres celowo wydzielony i sprawdzany osobno, zanim trafi do formularzy, żeby nie mieszać go ze zmianami funkcjonalnymi. Nie zmieniono sekcji 1-13.

## Aktualizacja 2026-12-03 (grupy przepisu jako lista wyboru, zalecana liczba porcji)

Podstawa: commit 87a4abc (71eaffd..HEAD). Zmiany widoczne dla użytkownika, dlatego poprzednia aktualizacja o „braku wpływu na produkt” przestaje być aktualna.

- **Admin: grupy przepisu wybiera się z listy wielokrotnego wyboru** zamiast checkboxów. Bez wybranej grupy formularz pokazuje „Wybierz co najmniej jedną grupę” jeszcze przed wysyłką; reguła „przepis ma co najmniej jedną grupę” nadal jest sprawdzana na serwerze (apps/admin `recipe-form.tsx`). Reguły biznesowe bez zmian.
- **Web: ekran przepisu pokazuje „Zalecana liczba porcji: N”**, gdy bazowa liczba porcji przepisu jest większa niż 1 (decyzja użytkownika 2026-12-03). Zastępuje dawne „Przepis bazowo” i jest widoczna stale, także po zmianie licznika, żeby było wiadomo, do czego wrócić. Przy przepisie na 1 porcję linii nie ma. Posiłek w planie nadal liczy się jako 1 porcja.
- **Poprawki list wyboru**: lista otwiera się nad stroną (nie jest przycinana przez przewijane kontenery) i dopasowuje wysokość do ekranu telefonu. Pole wymagane pokazuje komunikat przy próbie wysyłki.
- **Poprawione nieaktualne miejsce**: zdanie z poprzedniej aktualizacji, że formularze „nadal używają natywnych list i checkboxów”, nie jest już prawdziwe dla formularza przepisu w adminie. Wtedy natywne zostawały: lista pory i grupy w profilu (web), miara w formularzu produktu, filtry przepisów i produktów; od 8c30b83 to też podmienione i natywnych list nie ma.
- **Decyzje użytkownika z `tasks/ui-backlog.md` (2026-12-03)**: strona `/komponenty` w przyszłości przejdzie do Storybooka jako osobna aplikacja (planowane), a filtry po podmianie mają wysyłać się dopiero po akceptacji przyciskiem (wdrożone w 8c30b83).
- **Ryzyko techniczne bez wpływu na biznes**: admin dostał listę dozwolonych adresów developerskich, bo bez niej komponenty interaktywne nie działały przy otwarciu przez adres IP (dotyczy tylko pracy deweloperskiej).
- **Do powiedzenia na rozmowie**: drobna zmiana treści („zalecana liczba porcji”) wynikała z obserwacji, że „Przepis bazowo” mówiło mało, a dla dania na kilka osób warto stale pokazywać, ile porcji autor przepisu miał na myśli.
- Zmienione sekcje: sekcja 5 (zakres MVP, ekran przepisu), sekcja 6 (słownik: porcja), nagłówek „Stan na”.

## Aktualizacja 2026-12-04 (wyszukiwanie produktu, listy wyboru w pozostałych formularzach)

Podstawa: commity 6fe1a90 i 2eea9e9 (tylko opisy) oraz 8c30b83 (87a4abc..HEAD).

- **Admin: produkt w składnikach i zamiennikach przepisu wybiera się przez wyszukiwanie po fragmencie nazwy**, bez wpisywania polskich znaków (np. „mak” znajdzie „Mąka”). Przy długim katalogu produktów jest to szybsze niż przewijanie listy. Miara składnika to lista wyboru. Nowy zamiennik od razu ustawia kursor w polu produktu (apps/admin `ingredients-editor.tsx`).
- **Admin: miary w formularzu produktu i filtry przepisów oraz produktów używają nowych list wyboru.** Filtry wysyłają się dopiero przyciskiem „Filtruj” (decyzja z 2026-12-03, wcześniej oznaczona jako planowana, teraz wdrożona).
- **Web: pora i grupa posiłku w profilu wybiera się z nowej listy**, wygodniejszej na telefonie.
- **Natywnych list i checkboxów w formularzach już nie ma.** Zdania z poprzednich aktualizacji, że w profilu, miarach produktu i filtrach „zostają natywne” albo są „planowane do podmiany”, są nieaktualne. Reguły biznesowe bez zmian.
- **Znany błąd, jeszcze nienaprawiony (do decyzji):** miary produktu wracają z bazy w dowolnej kolejności, więc po zapisie mogą się pojawić ułożone inaczej niż je wpisano. Nie wpływa na gramy ani makro, jest to kwestia wygody.
- **Do powiedzenia na rozmowie**: po dodaniu list wyboru ujednoliciłem je we wszystkich formularzach; największy zysk dla administratora to wyszukiwanie produktu w przepisie, bo to najczęstsza czynność przy tworzeniu przepisów.
- Zmienione sekcje: sekcja 3 (panel admina), nagłówek „Stan na”, ta aktualizacja.
