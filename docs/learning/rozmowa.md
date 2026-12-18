# Jak opowiedzieć o Sano na rozmowie

Materiał do powtórki: wypowiedź na 2 minuty, historie w formacie STAR, pytania rekrutera z odpowiedziami i ćwiczenia z kodem. Odpowiedzi są krótkie, szczegóły są w plikach, do których odsyłają.

## Wersja 2-minutowa

> Sano to aplikacja do planowania posiłków, którą zbudowałem dla domu. Problem był prosty: kiedy pilnujesz kalorii, każdy przepis trzeba przeliczać na liczbę porcji, zamieniać łyżki na gramy i sumować dzień. Robiłem to w głowie albo w arkuszu.
>
> W Sano każdy domownik ma profil z celem kalorii i szablonem dnia, np. śniadanie 7–9 z grupy „Śniadania”, obiad 13–15, przekąska, kolacja. Na ekranie głównym widzi tydzień, wybiera dzień i do każdego posiłku wybiera przepis z grupy tego posiłku. Każdy posiłek w planie to jedna porcja, więc aplikacja od razu liczy makro dnia. W ciągu dnia oznaczam posiłki jako zjedzone albo pominięte, a podsumowanie pokazuje spożyte kalorie na tle celu i to, ile jeszcze zaplanowano. Kiedy gotuję dla kilku osób, na ekranie przepisu ustawiam liczbę porcji i dostaję gramy oraz miary domowe do odważenia.
>
> Druga część to panel do wprowadzania treści: produkty z makro na 100 g, przepisy ze składnikami i zamiennikami. Zadbałem o jakość danych. Gramy są jedynym źródłem prawdy, opublikowanego produktu nie da się edytować, a jeśli kalorie nie zgadzają się z makro, admin dostaje ostrzeżenie. Zamienniki są tylko podpowiedzią, więc plan zawsze ma jedną wartość kalorii.
>
> Świadomie odciąłem rzeczy, które nie dawały wartości dla domowników: logowanie (dostęp jest przez VPN), ogólną listę przepisów, losowanie posiłków. Inspirowałem się przepływem z aplikacji Respo, ale bez kopiowania wyglądu i treści. Każda aplikacja ma własną wersję i changelog po polsku, więc wiadomo, co działa na serwerze. Decyzje zapisuję w ADR-ach, a korekty po rozmowach z „właścicielem produktu” w pliku lekcji. Przepis może mieć sekcje, np. sos czy dip, z własnymi składnikami i krokami: jeden licznik porcji przelicza całość, a kalorie sosu wchodzą do planu dnia. W krokach można wskazać, ile danego składnika użyć w tym miejscu (część oliwy do smażenia, reszta do sosu), a aplikacja przelicza to razem z porcjami i pilnuje, żeby kroki nie opisały więcej, niż jest na liście. Przepisy mają zdjęcia potraw, które admin wgrywa, a użytkownik widzi na ekranie przepisu i jako miniatury w planie dnia. Web da się zainstalować na telefonie jak aplikację (ikona, start bez paska przeglądarki); działa też bez sieci: widać plan, przepisy i listy zakupów z ostatniej wizyty z datą pobrania, można oznaczyć posiłek i odhaczyć produkt, a zmiany wysyłają się po powrocie połączenia. Z zaplanowanych dni składam listę zakupów: aplikacja liczy ją z planu przy każdym odczycie, więc zmiana planu od razu zmienia listę, a porcje do kupienia ustawiam osobno dla każdego przepisu. Odhaczenia są w bazie, listę mogę udostępnić drugiemu domownikowi i obie osoby widzą zmiany na żywo. Zmiany zrobione offline nie nadpisują po cichu cudzych: przy konflikcie posiłku użytkownik dostaje komunikat.

## Historie (STAR)

### Historia 1: zmiana modelu grup przepisów

- **Sytuacja:** przepisy miały trafiać do grup, z których użytkownik wybiera posiłek. Model grup był niejasny.
- **Zadanie:** zaprojektować grupy w bazie i w panelu admina.
- **Działanie:** założyłem grupy jak kategorie w menu: jedna na przepis, z ręczną kolejnością. Po zobaczeniu ekranu właściciel produktu wskazał, że grupa to też np. „Do 450 kcal”, więc przepis pasuje do kilku, a kolejność nie ma znaczenia. Przebudowałem model na etykiety (wiele na przepis, sortowanie po nazwie) i zapisałem regułę: przy niejasnym modelu najpierw poproś o przykład.
- **Rezultat:** grupy działają jako etykiety, a później stały się podstawą szablonu posiłków. Koszt: cofnięta wersja i dodatkowa migracja. (lessons 2026-11-30, [decyzja 3](decyzje.md), [przepisy](konteksty/przepisy.md))

### Historia 2: planowanie tygodnia zamiast dnia

- **Sytuacja:** pierwsza część planu posiłków zakładała, że użytkownik widzi zawsze tylko dziś, a wybór dnia przyjdzie później.
- **Zadanie:** dostarczyć plan dnia z profilem, szablonem i wyborem przepisu.
- **Działanie:** w trakcie domykania użytkownik zwrócił uwagę, że referencja ma pasek tygodnia i że ludzie planują z wyprzedzeniem. Zmieniłem zakres przed zamknięciem zadania: tydzień pon–nd z kcal pod dniami, kalendarz z dowolną datą, edytowalne przeszłe dni. Przy okazji wyszły nowe przypadki: telefon trzyma sesję tygodniami, więc wybrany dzień wygasa następnego dnia, a „dziś” liczę w polskiej strefie czasu.
- **Rezultat:** planowanie tygodnia jest ekranem głównym. Lekcja: nie upraszczać zakresu wbrew temu, co pokazuje referencja. (lessons 2026-12-02, ADR 005 pkt 4, [decyzja 2](decyzje.md), [planowanie](konteksty/planowanie.md))

### Historia 3: makro i ostrzeżenia kcal na żywo

- **Sytuacja:** w formularzu przepisu admin dodaje składniki i zamienniki. Zaproponowałem liczenie makro i ostrzeżeń po zapisie, bo było prostsze, i dostałem zgodę.
- **Zadanie:** dać adminowi informację zwrotną o kaloriach przepisu i zamienników.
- **Działanie:** przy testach okazało się, że po dodaniu składnika kalorie stoją w miejscu i to wygląda na błąd. Przeszedłem na liczenie na żywo, z tych samych reguł co reszta systemu, bez kopiowania logiki do formularza.
- **Rezultat:** admin widzi makro na porcję i ostrzeżenia od razu. Lekcja: zgoda na skrót, którego użytkownik nie przetestował, nie jest prawdziwą decyzją. Przy wyborze „po zapisie” albo „na żywo” domyślnie „na żywo”. Tę samą zasadę zastosowałem później do ostrzeżenia kcal w formularzu produktu. (lessons 2026-11-30, [decyzja 8](decyzje.md), [katalog, UC-A3](konteksty/katalog.md#uc-a3-edycja-szkicu-produktu-i-kontrola-kcal))

### Historia 4: osobne wersje web i admina

- **Sytuacja:** dwie aplikacje wdrażane jako osobne obrazy, ale nie było wiadomo, która wersja działa na serwerze ani co się w niej zmieniło. Numer w `package.json` stał na `0.1.0` i nic go nie używało.
- **Zadanie:** dać każdej aplikacji własną wersję i changelog zrozumiały dla użytkownika, widoczne w aplikacji i na serwerze.
- **Działanie:** porównałem trzy podejścia: changelog z commitów, release-please, jedna wspólna wersja. Wybrałem Changesets: ręczny wpis po polsku przy zmianie widocznej dla użytkownika, wersje tylko dla aplikacji. Dodałem numer wersji w interfejsie i etykietę obrazu Dockera oraz zasady w konwencjach (ADR 006).
- **Rezultat:** każda aplikacja startuje od `0.1.0` z wpisem „stan wyjściowy MVP”. Koszt: trzeba pamiętać o wpisie, a `release:status` tylko przypomina i ma znane luki. ([decyzja 11](decyzje.md), [wydania](przekrojowe/wydania.md))

### Historia 5: magazyn zdjęć potraw

- **Sytuacja:** admin miał dodawać zdjęcia przepisów, a web je pokazywać. Pole na adres zdjęcia istniało od początku, ale nic go nie ustawiało. Web działa na telefonie, więc zdjęcie z aparatu nie może iść do przeglądarki w oryginale.
- **Zadanie:** dać zdjęciom miejsce, w którym obie aplikacje mogą je trzymać i odczytywać, bez ręcznej konfiguracji i bez opłat.
- **Działanie:** użytkownik wybrał magazyn S3, który da się wymienić bez zmian w kodzie, zamiast wspólnego wolumenu. Porównałem MinIO (bez darmowych obrazów i poprawek), RustFS (zbyt świeży) i Garage. Wybrałem Garage z kluczem tylko do odczytu dla web. Zmniejszanie zdjęć robię raz przy wgraniu. Przy przeglądzie wyszły dwa błędy: pierwsza wersja nazywała pliki skrótem treści, więc to samo zdjęcie wgrane dwa razy mogło skasować pliki, na które wskazywał przepis, a plik konfiguracyjny bez nowej linii na końcu sklejał dopisany sekret z ostatnią linią. Przeszedłem na losową nazwę każdego wgrania. W trakcie użytkownik rozważał rezygnację z S3 na rzecz plików na serwerze, ale zdecydował zostać przy Garage.
- **Rezultat:** zdjęcia działają w obu aplikacjach i w Dockerze, a odłożone zostały sprzątanie osieroconych plików i optymalizacja przechowywania. Koszt: dane w dwóch miejscach i kopia zapasowa dla obu. (ADR 008, `tasks/todo.md`, [decyzja 13](decyzje.md), [przepisy](konteksty/przepisy.md))

### Historia 6: aplikacja na telefonie bez udawania trybu offline

- **Sytuacja:** użytkownik chciał mieć Sano na telefonie jak aplikację. Service worker wymaga HTTPS, a serwer w domu miał tylko HTTP w VPN. Strony plan i przepisy są renderowane z bazy, więc „offline” nie jest drobiazgiem.
- **Zadanie:** dać ikonę i start bez paska przeglądarki oraz sensowny komunikat bez sieci, bez nowego, kosztownego elementu infrastruktury.
- **Działanie:** porównałem własne proxy z certyfikatem (każdy telefon musiałby go zainstalować) z Tailscale, który już był w domu i daje zaufany certyfikat. Wybrałem Tailscale. Odrzuciłem cache ostatnio oglądanych stron, bo pokazywałby nieaktualny plan bez ostrzeżenia, oraz bibliotekę do service workera, bo przy kilkudziesięciu liniach byłaby samą zależnością. Zostawiłem tylko stronę „Brak połączenia” (dane offline dodałem później, historia 10). Zauważyłem też, że wystawienie admina po HTTPS otwiera go dla całego tailnetu, więc zapisałem wymóg ograniczenia dostępu regułami ACL.
- **Rezultat:** aplikację zainstalowano i sprawdzono na telefonie. Koszt: bez sieci nie widać planu, a admin wymaga ustawienia ACL. Prawdziwy tryb offline dostał własną decyzję (historia 10). ([decyzja 14](decyzje.md), ADR 009, `tasks/todo.md`, [przegląd, wdrożenie](przeglad.md#wdrożenie))

### Historia 7: sos jako część przepisu, nie osobny przepis

- **Sytuacja:** do dania z sosem czosnkowym albo dipem trzeba było mieć jeden wpis w planie, ale z gramami i kaloriami sosu. Przepis miał jedną listę składników i jedną listę kroków.
- **Zadanie:** dodać dodatki do przepisu tak, by przeliczanie porcji i kcal dnia dalej miały jedną odpowiedź.
- **Działanie:** zaproponowałem sekcje przepisu: nazwa dowolna, własne składniki z zamiennikami i opcjonalne kroki, wspólny licznik porcji. Odrzuciłem osobny przepis na sos (drugi posiłek w planie) i słownik sekcji. Pytałem właściciela produktu o sześć rzeczy: czy sos liczy się do kcal (tak), czy ten sam produkt może być w głównej części i w sosie (tak, raz na część), co jest wymagane do publikacji (≥1 składnik w sekcji, kroki opcjonalne), kolejność w web, model danych i limity. Zaproponowałem 5 sekcji i 60 znaków nazwy, a on odpowiedział „zachowujemy zaufanie” do admina i limity wypadły. Review wskazało lukę: archiwalny produkt mógłby wejść do sosu, więc rola produktu jest teraz sprawdzana w obrębie części.
- **Rezultat:** sekcje działają w adminie i w web (sos po części głównej, z własną numeracją kroków). Koszt: po dodaniu sosu do istniejącego przepisu rosną kcal w już zapisanych dniach. ([decyzja 15](decyzje.md), `tasks/todo.md`, [przepisy](konteksty/przepisy.md#reguły))

### Historia 8: „trochę oliwy do smażenia, reszta do sosu”

- **Sytuacja:** oliwa była w przepisie jedną pozycją, a w kuchni idzie w dwa miejsca: część na patelnię, reszta do sosu. Kto gotuje na 4 porcje, musiał sam dzielić gramy z listy.
- **Zadanie:** pozwolić kroku wskazać, ile składnika użyć, tak żeby ilość przeliczała się z porcjami i nie rozjeżdżała z listą składników ani z makro.
- **Działanie:** porównałem zapis w osobnej strukturze (kroki jako JSON z wiązaniem do wiersza) ze znacznikiem w tekście kroku. Wybrałem znacznik: id wierszy składników zmieniają się przy każdym zapisie, więc wiązania i tak by nie było, a znacznik nie wymaga migracji. Właściciel produktu rozstrzygał cztery sprawy: wskazać można składnik z dowolnej części, pilnujemy sumy odwołań względem gramatury, odwołanie bez ilości to reszta, a wskazówki zostają bez odwołań. Admin nie pisze id, tylko nazwy produktów, ma podgląd kroku na żywo i przycisk „Wstaw składnik” z podpowiedzią „zostało X g”. Review znalazło m.in., że nazwa „Główna” musi być zarezerwowana, bo inaczej sekcja mogłaby się tak nazywać i odwołanie byłoby niejednoznaczne.
- **Rezultat:** w seedzie oliwa 10 g jest podzielona na 5 g do smażenia indyka i resztę do cukinii, a na 4 porcjach web pokazuje 10 g. Makro bez zmian. Koszt: w krokach nie ma zwykłych nawiasów klamrowych, a zmniejszenie gramatury składnika z odwołaniem blokuje zapis. ([decyzja 16](decyzje.md), `tasks/todo.md`, [przepisy](konteksty/przepisy.md#reguły))

### Historia 9: lista zakupów, którą można wspólnie odhaczać

- **Sytuacja:** z planu na tydzień trzeba było zrobić zakupy, a na sklep często idą dwie osoby. Plan to 1 porcja na posiłek, ale gotuje się zwykle na więcej osób.
- **Zadanie:** jedna lista produktów z sumą ilości z wybranych dni, z porcjami do kupienia, odhaczaniem i podziałem między dwie osoby, bez rozjeżdżania się z planem.
- **Działanie:** zaproponowałem odhaczanie w `localStorage`, ale użytkownik to odrzucił: lista ma być na drugim urządzeniu i u drugiej osoby, więc zapis w bazie. Zamiast zapisanej kopii pozycji (snapshot) liczę je z planu przy każdym odczycie, a zapisuję tylko decyzje: dni, ręczne porcje, odhaczenia i udostępnienia. Użytkownik wybrał trzy opcje dni (tydzień, 14 dni, wybrane dni) i porcje osobno dla każdego przepisu. Przy udostępnianiu zwrócił uwagę, że kiedyś dojdzie logowanie, więc zamiast linku z tokenem udostępniam konkretny profil, a „kto działa” przychodzi z warstwy aplikacji, nie z formularza (nowa reguła w lekcjach). Na pytanie o odświeżanie na żywo zapytałem, czy WebSocket, a wybraliśmy SSE: kanał jest potrzebny tylko w jedną stronę, a Next nie obsługuje WebSocketów w Route Handlerach. Review znalazło m.in. brak ponownego łączenia po zerwaniu połączenia z bazą i możliwość ustawienia porcji przepisowi, którego nie ma na liście.
- **Rezultat:** zakładka „Zakupy”, lista z sumą gramów i źródłem pozycji, porcje −/+ z „Przywróć”, odhaczanie widoczne u drugiej osoby bez przeładowania. Koszt: bez logowania udostępnienie to wygoda, nie zabezpieczenie, „Nowa lista” kasuje poprzednią, a odhaczony produkt zostaje odhaczony mimo zmiany ilości w planie. ([decyzje 17–20](decyzje.md), ADR 010, [planowanie](konteksty/planowanie.md#reguły))

### Historia 10: plan i zakupy bez sieci, bez udawania, że dane są aktualne

- **Sytuacja:** aplikację da się zainstalować na telefonie, ale w kuchni w trybie samolotowym, w sklepie bez zasięgu albo przy wyłączonym serwerze widać było tylko „Brak połączenia”. Użytkownik chciał oglądać plan i zakupy oraz zapisać proste zmiany później. Jednocześnie wcześniej odrzuciłem cache stron, bo pokazywałby nieaktualny plan bez ostrzeżenia.
- **Zadanie:** dać plan, przepisy i listę zakupów offline tak, żeby było widać, z kiedy są dane, a zmiany nie gubiły się po cichu ani nie nadpisywały cudzych.
- **Działanie:** zamiast zapisanych stron zapisujemy w telefonie kopię danych (migawkę) z datą, a zmiany trafiają do kolejki wysyłanej po powrocie sieci. Zapytałem użytkownika o sześć rzeczy i zaakceptował rekomendacje: offline tylko oznaczanie posiłków i odhaczanie zakupów (wybór przepisu wymagałby całej puli przepisów w telefonie), licznik porcji działa, 14 dni danych, konflikt posiłku to komunikat zamiast „ostatni zapis wygrywa”, bez zapisu zwykłych przycisków do kolejki i bez zdjęć. Odrzuciłem aplikację „local-first” (przebudowa architektury) i systemową synchronizację w tle (nie działa na iPhonie). W trakcie wdrożenia użytkownik zdecydował o wysyłce kolejki endpointem zamiast Server Action, bo widok offline działa pod dowolnym adresem. Review znalazło m.in. ryzyko, że zapisane zmiany zniknęłyby z telefonu, zanim pobierze się nowa migawka.
- **Rezultat:** plan, przepisy z licznikiem porcji i zakupy działają bez sieci, z paskiem „dane z …”, a test na telefonie (zainstalowana aplikacja, tryb samolotowy) przeszedł. Koszt: dane leżą na telefonie (Safari może je usunąć po ok. 7 dniach), zmiana offline może przepaść przy konflikcie, a planu nie da się offline zmienić. ([decyzje 22–25](decyzje.md), ADR 011, [offline](przekrojowe/offline.md))

## Pytania produktowe

1. **Kto jest użytkownikiem?**
   Domownicy, którzy planują posiłki pod cel kalorii, każdy z własnym profilem. Druga rola to administrator treści, który wprowadza produkty i przepisy w panelu ([przegląd](przeglad.md#użytkownicy-i-role)).

2. **Jaki problem rozwiązujesz?**
   Ręczne przeliczanie przepisów na porcje, zamianę miar domowych na gramy i sumowanie kalorii dnia względem celu.

3. **Czym to się różni od Respo albo innych aplikacji?**
   Przepływ jest podobny, ale to prywatna aplikacja na własnej bazie przepisów. Inaczej rozwiązane: grupy jako etykiety, wybór tylko z grupy posiłku, zamienniki bez wyboru, kontrola jakości danych w katalogu. Nie kopiuję wyglądu ani treści.

4. **Jak priorytetyzowałeś zakres MVP?**
   Najpierw to, bez czego nie ma wartości: katalog z poprawnymi danymi, przepisy, przeliczanie porcji, plan dnia. Wycinałem to, co dla domowników w VPN nie daje wartości: logowanie, publiczny dostęp, losowanie, ogólną listę przepisów ([czego świadomie nie ma](decyzje.md#czego-świadomie-nie-ma)). Plan dnia podzieliłem na część A (plan i wybór) i B (zjedzony / pominięty, podsumowanie), obie działają.

5. **Dlaczego bez logowania?**
   Dostęp jest tylko przez VPN dla zaufanych osób. Koszt znam: każdy może wejść w cudzy profil. Logowanie jest warunkiem wyjścia poza dom ([decyzja 1](decyzje.md)).

6. **Jak mierzyłbyś sukces?** (w repo nie ma metryk ani analityki; odpowiedź zaakceptowana 2026-12-02)
   Odsetek dni tygodnia z zaplanowanymi wszystkimi posiłkami, odsetek posiłków oznaczonych jako zjedzone lub pominięte, liczba dni, w których spożyte kcal mieszczą się w np. ±10% celu, oraz liczba opublikowanych przepisów na grupę.

7. **Jak dbasz o jakość danych?**
   Gramy jako źródło prawdy, limity fizyczne na 100 g, ostrzeżenie o niespójnych kaloriach, zamrożenie opublikowanych produktów, słowniki zamiast wolnego tekstu, publikacja przepisu tylko gdy jest kompletny ([katalog](konteksty/katalog.md)).

8. **Dlaczego zamienników nie da się wybrać?**
   Plan ma mieć jedną wartość kalorii, a zamiennik ma dobraną gramaturę do podobnych kcal. Koszt: plan nie wie, że użyto zamiennika ([decyzja 5](decyzje.md)).

9. **Co byś zrobił inaczej?**
   Wcześniej pytałbym o przykłady przy niejasnym modelu (grupy) i nie upraszczałbym zakresu wbrew referencji (tydzień). Wcześniej zapytałbym też, do czego służą porcje: najpierw licznik porcji był przy każdym posiłku w planie i liczył makro dnia na N porcji, a użytkownik planuje tylko to, co sam zje. Skończyło się usunięciem porcji z planu i migracją, która przeliczyła zapisane dni ([decyzja 9](decyzje.md)). Pierwsze testy domeny dodałbym wcześniej, bo przeliczenia to najwrażliwsze miejsce.

10. **Jak zbierałeś wymagania?**
    Z referencji ekranów i przez pytania do właściciela produktu przed każdym zadaniem: propozycje z domyślną odpowiedzią, akceptacja, a korekty zapisuję jako reguły w pliku lekcji.

11. **Jak dokumentujesz decyzje?**
    ADR-y dla decyzji architektonicznych i produktowych, plik lekcji dla korekt użytkownika, opis modelu domeny w architekturze. Stała kolejność po każdej funkcji: zmiany (z changesetem, gdy zmiana jest widoczna dla użytkownika) → przegląd kodu → aktualizacja opisów w `docs/learning/` (`CLAUDE.md` Workflow pkt 7–9). Opisów nie aktualizuję przed przeglądem, bo poprawki z przeglądu zmieniają kod. Opisy porównuję z kodem i to, czego jeszcze nie ma, oznaczam jako planowane.

12. **Co się dzieje, gdy admin zmieni przepis, który ktoś ma w planie?**
    Plan wskazuje przepis, więc kcal w zapisanych dniach się zmienią, także „spożyte” w przeszłych dniach. Archiwalny przepis zostaje w planie, ale nie da się go wybrać na nowo. To świadomy kompromis na MVP ([decyzja 7](decyzje.md)).

13. **Jakie widzisz ryzyka?**
    Bezpieczeństwo zależy tylko od VPN, backup bazy ustalony, ale jeszcze niewdrożony, zmiany modelu mogą przeliczać historię, brak testów automatycznych, admin bez logowania jest pod HTTPS dla całego tailnetu, więc trzeba ograniczyć go regułami ACL, dane offline leżą na telefonie i Safari może je usunąć po ok. 7 dniach, a bez zapisanych danych bez sieci jest tylko strona „Brak połączenia” ([przegląd, wdrożenie](przeglad.md#wdrożenie), [offline](przekrojowe/offline.md)).

14. **Co dalej?**
    Tryb offline dla tygodnia i zakupów już jest (migawka, kolejka zmian, synchronizacja). Dalej to logowanie, które uszczelni udostępnianie i dane na telefonie. Zdjęcia potraw już są, zostaje ich sprzątanie i kopia zapasowa magazynu. Dla admina masowa podmiana archiwalnych produktów ([kierunki rozwoju](otwarte-pytania.md#kierunki-rozwoju)).

15. **Jak to by się skalowało na więcej użytkowników?**
    Model profilu da się zamienić na konto. Przed wyjściem poza dom potrzebne są logowanie, backup i rozdzielenie ról. Panel admina jest osobną aplikacją, więc można go zabezpieczyć niezależnie.

16. **Skąd wiadomo, jaka wersja aplikacji działa na serwerze i co się zmieniło?**
    Każda aplikacja ma własny numer SemVer, widoczny w jej interfejsie i w etykiecie obrazu Dockera. Zmiany opisuję ręcznie po polsku w `CHANGELOG.md`, przez Changesets ([wydania](przekrojowe/wydania.md)).

17. **Skąd pewność, że architektura nie rozjedzie się z czasem?**
    Granice są w lincie, nie w dokumentacji. Kolejność zależności kontekstów (współdzielone, katalog, przepisy, planowanie; ustawienia osobno) i warstw backendu pilnuje Sheriff z jednego pliku konfiguracji, a między pakietami zwykłe reguły importów. Naruszenie to błąd lintu, a krok bez czystego lintu nie jest skończony (ADR 007, [decyzja 12](decyzje.md#główne-decyzje)). Koszt: narzędzie w wersji 0.x i jeden plik konfiguracji do utrzymania.

18. **Jak rozwiązałeś zdjęcia potraw?**
    Admin wgrywa zdjęcie w osobnym formularzu, a z jednego pliku powstaje miniatura i trzy szerokości, więc telefon nie ściąga zdjęcia z aparatu. Pliki leżą w darmowym serwerze S3 (Garage) w Docker Compose, a przeglądarka dostaje je przez aplikację. Brak zdjęcia to grafika talerza z napisem „Brak zdjęcia” ([przepisy](konteksty/przepisy.md#reguły), [decyzja 13](decyzje.md)).

19. **Dlaczego Garage, a nie najprostszy wolumen albo MinIO?**
    Użytkownik chciał magazynu S3, który da się wymienić bez zmian w kodzie, a MinIO nie ma już darmowych obrazów Dockera. Wolumen byłby prostszy i użytkownik rozważał do niego wrócić, ale został przy Garage. Koszt: dane w dwóch miejscach (baza i magazyn) i dodatkowa kopia zapasowa ([decyzja 13](decyzje.md)).

20. **Czy to działa offline?**
    Tak, w zakresie, który ma sens w kuchni i w sklepie. Po jednej wizycie online telefon trzyma plan na bieżący i następny tydzień, przepisy z tych dni (licznik porcji działa) i listy zakupów, z paskiem „Bez połączenia · dane z …”. Offline można oznaczyć posiłek jako zjedzony lub pominięty i odhaczyć produkt. Wybór przepisu, porcje listy i profil wymagają sieci. Zmiany wysyłają się same po powrocie połączenia ([offline](przekrojowe/offline.md), [decyzje 22–25](decyzje.md)).

21. **Po co Tailscale i HTTPS, skoro aplikacja jest tylko w domu?**
    Instalowalna aplikacja wymaga service workera, a ten działa tylko po HTTPS. Tailscale już był, daje publicznie zaufany certyfikat bez instalowania własnego na każdym telefonie i nie wystawia aplikacji do internetu. Koszt: admin bez logowania jest osiągalny dla całego tailnetu, więc dostęp do niego ograniczam regułami ACL ([decyzja 14](decyzje.md), [wdrożenie](przeglad.md#wdrożenie)).

22. **Jak działa sos albo dip w przepisie?**
    To sekcja przepisu: własne składniki z zamiennikami i opcjonalne kroki. Porcje są wspólne, więc jeden licznik przelicza wszystko, a kalorie sosu liczą się do posiłku. W web sekcje idą po części głównej, z podtytułem ([decyzja 15](decyzje.md), [przepisy](konteksty/przepisy.md#reguły)).

23. **Dlaczego sekcje nie mają limitu?**
    Admin jest zaufany, a limit byłby tylko przeszkodą. Zaproponowałem 5 sekcji i 60 znaków, właściciel produktu to odrzucił. Nazwa musi tylko być niepusta i unikalna w przepisie.

24. **Jak kroki mówią, ile czego użyć?**
    Krok może wskazać składnik albo zamiennik z dowolnej części przepisu, z ilością w gramach albo bez. Bez ilości oznacza resztę, np. oliwa 10 g: 5 g do smażenia i reszta do sosu. W aplikacji to pogrubiony fragment „oliwa z oliwek (1 x łyżeczka, 5 g)”, przeliczony na wybraną liczbę porcji. Odwołania niczego nie zmieniają w makro ([decyzja 16](decyzje.md), [przepisy](konteksty/przepisy.md#reguły)).

25. **Dlaczego suma odwołań nie może przekroczyć gramatury?**
    Krok nie może opisać więcej oliwy, niż jest do odważenia. Mniejsza suma jest dozwolona, bo nie każdy gram musi być opisany. Zmniejszenie gramatury albo usunięcie składnika z odwołaniem blokuje zapis, a admin widzi błąd na żywo, zanim zapisze.

26. **Dlaczego odwołanie to tekst w kroku, a nie osobna struktura?**
    Id wierszy składników zmieniają się przy każdym zapisie, więc nawet struktura JSON nie miałaby stałego klucza do wiersza. Znacznik w tekście nie wymaga migracji, a admin i tak widzi zapis z nazwami produktów. Koszt: zwykłe nawiasy klamrowe w krokach są zarezerwowane dla odwołań ([decyzja 16](decyzje.md)).

27. **Jak działa lista zakupów?**
    Użytkownik wybiera dni (ten tydzień, 14 dni albo pojedyncze dni z tego i następnego tygodnia), a aplikacja sumuje składniki zaplanowanych posiłków z przepisem po produktach i pokazuje, z których przepisów pochodzą. Lista zapisuje tylko decyzje użytkownika: dni, ręczne porcje, odhaczenia i udostępnienia ([decyzje 17 i 18](decyzje.md), [planowanie](konteksty/planowanie.md#reguły)).

28. **Dlaczego pozycje listy nie są zapisane, tylko liczone?**
    Plan się zmienia, a zapisana kopia rozjeżdżałaby się z nim i trzeba by ją poprawiać ręcznie. Liczone pozycje zmieniają się razem z planem. Koszt: każdy odczyt liczy przepisy od nowa (najwyżej 14 dni po 8 posiłków, co jest tanie), a odhaczony produkt zostaje odhaczony, nawet gdy jego ilość się zmieni ([decyzja 17](decyzje.md)).

29. **Czemu porcje do kupienia ustawia się osobno dla każdego przepisu?**
    W planie posiłek to 1 porcja, ale gotuje się często na więcej osób, i to różnie dla różnych dań. Domyślnie jest tyle porcji, ile zaplanowanych posiłków, a ręcznie 0–112 (0 = nie kupuję, 112 to 14 dni po 8 posiłków). To niczego nie zmienia w planie ani w makro dnia ([decyzja 18](decyzje.md)).

30. **Dlaczego odhaczenia są w bazie, a udostępnianie wskazuje profil, a nie link?**
    Pierwsza propozycja to `localStorage`, ale użytkownik chciał widzieć listę na drugim urządzeniu i u drugiej osoby. Link z tokenem działa dla każdego, kto go ma, i po dodaniu logowania trzeba by go wymienić, a udostępnienie profilowi przejdzie na konta bez zmian w domenie. Koszt: bez logowania to wygoda, nie zabezpieczenie ([decyzja 19](decyzje.md), lessons 2026-12-14).

31. **Czemu SSE, a nie WebSocket?**
    Zmiany idą zwykłymi formularzami, więc kanał jest potrzebny tylko w jedną stronę: serwer mówi „coś się zmieniło”, a strona pobiera listę od nowa. Next nie obsługuje WebSocketów w Route Handlerach, więc wymagałyby własnego serwera albo osobnego kontenera. Odpytywanie co kilka sekund obciążałoby serwer bez potrzeby ([decyzja 20](decyzje.md)).

32. **Co widzi druga osoba, której udostępniłeś listę?**
    Listę w swojej zakładce „Zakupy” jako „Lista od: …”. Może odhaczać i zmieniać porcje, ale nie zmienia dni ani udostępnienia i nie usuwa listy. Inny profil nie widzi jej wcale, dla niego lista nie istnieje ([planowanie](konteksty/planowanie.md#reguły)).

33. **Co się dzieje w adminie, gdy w trakcie wpisywania przepisu brakuje grupy albo produktu?**
    Link prowadzi do słownika w nowej karcie, więc wpisane pola zostają. Po powrocie do karty lista wyboru odświeża się sama. Wcześniej link w tej samej karcie gubił niezapisane pola. Odświeżam tylko listę, a nie całą stronę, żeby formularz nadal pamiętał wersję przepisu: cudza zmiana kończy się konfliktem przy zapisie, a nie cichym nadpisaniem. ([decyzja 21](decyzje.md))

34. **Dlaczego zapisujesz dane w telefonie, a nie same strony?**
    Zapisane strony pokazywałyby plan bez informacji, że jest nieaktualny, i nie dałoby się w nich pokazać zmian zrobionych offline. Kopia danych (migawka) ma datę pobrania widoczną na ekranie i jest widokiem, który rysuje się z danych, więc zmiany nakładają się od razu. Koszt: dane leżą na telefonie i trzeba było rozdzielić widoki na wspólną część i dwa opakowania ([decyzja 22](decyzje.md)).

35. **Co użytkownik może zrobić offline i dlaczego tylko to?**
    Oznaczyć posiłek (zjedzony, pominięty, cofnięcie) i odhaczyć produkt na liście. To rzeczy robione „w biegu”. Wybór przepisu wymagałby w telefonie wszystkich przepisów z grup, a lista zakupów przelicza się z planu na serwerze, więc reszta czeka na połączenie. Użytkownik zaakceptował ten zakres ([decyzja 23](decyzje.md)).

36. **Co się dzieje, gdy zmienię posiłek offline, a ktoś zmienił go u siebie?**
    Moja zmiana nie nadpisuje cudzej. Po powrocie sieci dostaję komunikat „Nie zapisano: Obiad pt. 18 gru (zjedzony). W międzyczasie zmieniono to na innym urządzeniu.”, który zostaje, aż go zamknę. Odhaczenie produktu nie ma konfliktu treści, bo to prosta decyzja „kupione albo nie”, więc wygrywa ostatni zapis (może je tylko odrzucić brak produktu na liście po zmianie planu albo usunięta lista, a chwilowa kolizja zapisu zostawia je w kolejce bez komunikatu) ([decyzja 24](decyzje.md)).

37. **Czy offline mogę oznaczyć jako zjedzony posiłek z przyszłości?**
    Nie. Reguła „Zjedzony tylko dziś i wstecz” obowiązuje bez sieci: „dziś” liczy zegar telefonu, a przy wysyłce serwer sprawdza to jeszcze raz własnym zegarem i odrzuca taką zmianę z komunikatem ([offline](przekrojowe/offline.md#reguły)).

38. **Co jest największym ryzykiem trybu offline?**
    Dane na telefonie. Safari może je usunąć po ok. 7 dniach bez otwierania aplikacji, razem z niewysłanymi zmianami, a bez logowania kopia zostaje na telefonie także po wyjściu z VPN. „Zmień profil” usuwa dane poprzedniego profilu. Prosimy przeglądarkę o trwałe przechowywanie, ale nie musi się zgodzić ([offline](przekrojowe/offline.md#ryzyka-biznesowe)).

### Pytania, na które repo nie odpowiada

Propozycje odpowiedzi zaakceptował właściciel produktu (2026-12-02), więc można ich używać na rozmowie.

| Pytanie                                                                  | Odpowiedź                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jaki jest model biznesowy?                                               | Brak, to projekt prywatny dla domu. Gdyby wyjść na rynek: subskrypcja dla osób na diecie albo narzędzie dla dietetyków, którzy przygotowują bazę przepisów dla podopiecznych.                                                                                                                                                             |
| Kim jest „właściciel produktu” i kim administrator?                      | W praktyce autor i domownicy. Repo mówi tylko o „użytkowniku” i „właścicielu produktu” w lekcjach.                                                                                                                                                                                                                                        |
| Ile osób faktycznie używa aplikacji i ile jest przepisów?                | Kilka profili domowych. Seed ma jeden profil „Domowy” (cel 2000 kcal, 4 posiłki). Liczb z produkcji repo nie zna.                                                                                                                                                                                                                         |
| Skąd pochodzą wartości odżywcze produktów?                               | Wpisywane ręcznie z etykiet albo tabel wartości odżywczych. Integracji zewnętrznych brak.                                                                                                                                                                                                                                                 |
| Kto odpowiada za backup i jak często?                                    | Codzienny zrzut bazy na osobny dysk. Zapisane w ADR 002 jako ustalone, jeszcze niewdrożone.                                                                                                                                                                                                                                               |
| Czy aplikacja ma wspierać diety specjalne (np. bezglutenowa)?            | Dziś tylko przez zamienniki i grupy. Brak oznaczeń alergenów w modelu.                                                                                                                                                                                                                                                                    |
| Co z prywatnością danych (plany jedzenia)?                               | Dane zostają na domowym serwerze, bez zewnętrznych usług. Przy kontach potrzebne będą zasady RODO.                                                                                                                                                                                                                                        |
| Czy przykładowe przepisy mają zdjęcia?                                   | Nie. Seed (`packages/db/prisma/seed.ts`) tworzy przepisy bez zdjęć, więc w świeżej bazie widać grafikę „Brak zdjęcia”. Zdjęcia wgrywa się w adminie, a `pnpm db:seed` czyści bazę, ale nie magazyn.                                                                                                                                       |
| Czy przykładowe przepisy mają sekcje?                                    | Tak, jedna: „Bulgur z indykiem i cukinią” ma „Sos jogurtowy” (z czosnkiem, ok. 500 kcal na porcję z sosem). Reszta przepisów z seeda jest bez sekcji (`packages/db/prisma/seed.ts`). Ten sam przepis pokazuje odwołania w krokach: oliwa 10 g jest podzielona na 5 g do smażenia i resztę (bez podanej ilości), a w sosie jest 5 g oliwy. |
| Czy seed ma listę zakupów?                                               | Tak, jedną: profil „Domowy” ma listę na bieżący tydzień z bulgurem na 4 porcje zamiast 3, odhaczonym bananem i udostępnieniem drugiemu profilowi (`packages/db/prisma/seed.ts`). Po `pnpm db:seed` profile dostają nowe id.                                                                                                               |
| Czy domownicy używają trybu offline i jak często zdarzają się konflikty? | Repo tego nie mierzy. Test na telefonie (zainstalowana aplikacja, tryb samolotowy) zaliczył użytkownik 2026-12-18. Przy kilku domownikach konflikt posiłku to rzadki przypadek (ktoś zmienia ten sam posiłek na dwóch urządzeniach)                                                                                                       |
| Co z danymi, gdy Safari usunie dane witryny po ok. 7 dniach?             | Aplikacja pobierze migawkę od nowa przy następnej wizycie online. Niewysłane zmiany z kolejki przepadają. Skala problemu nie jest zmierzona (ADR 011, „Konsekwencje”)                                                                                                                                                                     |
| Dlaczego Next.js i jeden stack?                                          | ADR 001: jeden język i wspólne typy od bazy do UI, brak potrzeby osobnego API.                                                                                                                                                                                                                                                            |

Metryki sukcesu: zob. pytanie 6.

## Pytania techniczne

### Architektura

1. **Dlaczego DDD w tak małej aplikacji?**
   Bo najważniejsza wartość aplikacji to reguły, a nie ekrany: przeliczanie porcji, cykle życia, „przepis tylko z grupy posiłku”, „zjedzony tylko dziś i wstecz”. Domena jest czystym TypeScriptem bez Next i Prisma (`packages/domain`), więc reguły są w jednym miejscu, działają w obu aplikacjach i w przeglądarce (`@sano/core/preview`), a testy po MVP nie będą potrzebowały bazy. Koszt (porty, mappery, fasady) jest umiarkowany, bo użyłem jawnych fabryk zamiast kontenera DI (ADR 004, „Rozważane alternatywy”).

2. **Dlaczego Server Actions, a nie REST API?**
   Jeden stack i jeden proces na aplikację, wspólne typy od bazy do UI, brak drugiej warstwy autoryzacji (ADR 001, ADR 004). Kosztem jest brak publicznego API dla przyszłej aplikacji natywnej. Wtedy Route Handlers wołałyby te same fasady.

3. **Po co dwie fasady (`getWebCore`, `getAdminCore`)?**
   Żeby granica między aplikacjami była w typach, a nie w dyscyplinie. `WebCore` nie ma `deleteProduct` ani `publishRecipe`, nie ładuje ich kodu, a próbę importu fasady admina zatrzymuje ESLint (ADR 004). Fasada web ma zapis tylko w planowaniu i profilach (ADR 005, [przegląd](przeglad.md#mapa-systemu)).

4. **Dlaczego config Sheriffa jest w korzeniu repo, a nie w pakiecie?**
   Sheriff szuka `sheriff.config.ts` w katalogu ostatniego `tsconfig` w łańcuchu `extends`. `packages/core` i `packages/domain` dziedziczą po `tsconfig.base.json`, więc config w pakiecie jest po cichu ignorowany (domyślne ustawienia, zero reguł). Stąd jeden `sheriff.config.ts` w korzeniu z tagami `domain:*`, `core-app:*`, `core:*` (ADR 007).

5. **Dlaczego Sheriff nie zastąpił `no-restricted-imports`?**
   Nie rozwiązuje importów pakietów workspace: `@sano/domain` czy `@sano/db` trafiają do `unresolvedImports`. Granice kontekstów i warstw wewnątrz pakietu (ścieżki względne) pilnuje Sheriff, a granice między pakietami (domena bez Prisma i Next, `@sano/db` tylko w `infrastructure` i `composition`, zakaz `import()`) zostają przy `packages/*/eslint.config.mjs`. Pakiet `packages/db` ma własny config z jedną regułą: `src/` bez `@sano/*`. Domena jest tam tylko devDependency seeda (`checkStepReferences`), bo core zależy od db, a seed ma tych samych reguł odwołań co admin (ADR 007).

6. **Po co `restore` obok `create`?**
   `create` sprawdza pełne reguły zapisu. `restore` (odczyt z bazy) sprawdza tylko to, bez czego obiekt nie ma sensu. Zaostrzenie reguły albo ręczny wpis w bazie nie może więc wyłączyć listy w web, a pełne reguły zadziałają przy następnej edycji (`Product.restore`, `Recipe.restore`, `DayPlan.restore`).

7. **Jakie błędy rozróżniasz i jak trafiają do UI?**
   `ZodError` (pole), `ValidationError` (reguła domeny z polem), `ConflictError` (konflikt, opcjonalnie z polem), `DomainError` (komunikat ogólny), `NotFoundError` (not-found). Mapuje je `toFormError`. Każdy inny błąd jest awarią i trafia do error boundary ([przegląd](przeglad.md#błędy-i-walidacja)).

8. **Co byś zmienił przy skalowaniu?**
   - Logowanie i konta (profil może stać się kontem, ADR 005), bo dziś bezpieczeństwo to tylko VPN.
   - Testy domeny i use case'ów z repozytoriami w pamięci (moduły biorą `Pick<Repositories>`).
   - Unikalność nazw bez wielkości liter w bazie (indeks na `lower(name)`), a nie tylko w use case'ie.
   - Snapshot makro w planie dnia, jeśli historia ma być niezmienna.
   - Zapytania zbiorcze zamiast pętli `update` w transakcjach.
   - Cache odczytu katalogu.
   - Przy aplikacji natywnej: Route Handlers albo API nad tymi samymi fasadami.
   - Wybór przepisu offline (dziś migawka nie ma puli przepisów z grup, ADR 011): wymagałby zapisania ich w telefonie i przeliczania listy zakupów po stronie klienta.

### Reguły i przeliczenia

9. **Jak działa przeliczanie porcji?**
   `scaleRecipe` w `packages/domain/src/recipes/portion-calculator.ts`: mnożnik `porcje / porcje_bazowe`, gramy każdego składnika i zamiennika razy mnożnik, makro z wartości na 100 g, suma tylko ze składników (części głównej i wszystkich sekcji, bez zamienników) i podział przez porcje. Gramy są źródłem prawdy, miara domowa to prezentacja. Przykład liczbowy w [przepisach](konteksty/przepisy.md#przeliczanie-porcji-i-makro).

10. **Gdzie i dlaczego zaokrąglasz?**
    Tylko w `@sano/core/format`, przy wyświetlaniu. Obliczenia idą na surowych liczbach, żeby suma się nie rozjeżdżała, a web i admin pokazywały to samo ([przepisy](konteksty/przepisy.md#gdzie-są-zaokrąglenia-i-dlaczego-tylko-w-sanocoreformat)).

11. **Gdzie jest walidacja i dlaczego w domenie, a nie w formularzu?**
    Na trzech poziomach: zod w use case'ie (kształt i zakres, błąd przy polu), domena przez `invariant` (niezmienniki), reguły zależne od bazy w use case'ie. Server Action to publiczny `POST`, więc walidacja w UI niczego nie gwarantuje. Przykład: reguła grupy posiłku jest w `DayPlan.chooseRecipe`, bo spreparowane żądanie ominęłoby listę na ekranie (`tasks/lessons.md`, sekcja UI).

12. **Dlaczego opublikowanego produktu nie da się edytować, a przepis tak?**
    Produkt jest współdzielony przez wiele przepisów i planów. Cicha zmiana makro zmieniłaby wszystko wstecz, więc poprawka to nowy produkt i archiwizacja starego. Przepis to treść, którą często się poprawia. Musi tylko pozostać pełny (`Recipe.create` → `assertPublishable`). Kompromis: edycja opublikowanego przepisu zmienia kcal zapisanych dni ([decyzje 6 i 7](decyzje.md)).

13. **Jak działa podgląd makro na żywo w adminie, skoro domena ma być na serwerze?**
    Domena jest czysta, więc może działać w przeglądarce. `@sano/core/preview` nie ma `server-only`, zamienia tekst z pól na liczby (`parseDecimal`) i woła `nutritionPerServing`, `checkSubstituteKcal` oraz `checkKcalConsistency` (`previewProductKcal`; limity zapisu sprawdza wspólne `isPlausiblePer100g`). Reguła jest jedna, bez kopii w aplikacji. Dane produktów dostarcza serwer w `RecipeFormDto`, próg ostrzeżenia produktu serwer przekazuje do formularza jako prop. Wynik mapuje na DTO to samo `toKcalCheckDto` co strona serwerowa.

14. **Dlaczego składniki przepisu zapisujesz metodą „usuń i wstaw”?**
    Nic poza przepisem nie wskazuje na id składników, a aktualizacja wiersz po wierszu złamałaby unikalność produktu w części (`@@unique([recipeId, sectionId, productId])` i indeks częściowy dla części głównej) przy zamianie produktów między wierszami. Sekcje, składniki i zamienniki wstawiam trzema `createMany` (id nadaje domena), żeby liczba zapytań nie rosła z rozmiarem przepisu. Miary produktu zapisuję odwrotnie, po id (`upsert`), bo wskazują na nie przepisy ([przepisy](konteksty/przepisy.md#zapis-przepisu-w-bazie)).

### Planowanie

15. **Dlaczego dzień planu nie jest w adresie?**
    To decyzja użytkownika (ADR 005 pkt 4). Wybrany dzień jest w ciasteczku sesyjnym `data@dzieńWyboru`. `ResolveDay` uznaje go tylko w dniu wyboru, bo na telefonie ciasteczko sesyjne żyje tygodniami i aplikacja otwierałaby się na „wczoraj”. Żeby zmiana nie trafiła w inny dzień niż widoczny, formularze odsyłają `PlanContext`.

16. **Kiedy powstaje plan dnia w bazie?**
    Przy pierwszej zmianie, a nie przy odczycie. `GetDayPlan` zwraca podgląd z szablonu (`DayPlan.fromTemplate`, `saved: false`). Pierwszy `chooseRecipe` albo `changeState` (np. „Pomiń” w pustym dniu) zapisuje dzień z posiłkami. Jeśli szablon zmienił się od wyświetlenia, zmiana jest odrzucana, bo „posiłek 2” mógłby być już czymś innym.

17. **Co się dzieje z zapisanymi dniami po zmianie szablonu albo usunięciu grupy?**
    Nic się nie przepisuje. `MealSlot` ma kopię nazwy, pory i grupy. Usunięcie grupy zostawia w dniu `groupId = null` (`SetNull`), a taki posiłek nie przyjmie nowego przepisu. Usunięcia grupy używanej w szablonie blokuje `deleteIfUnused`.

18. **Jak liczysz „dziś”?**
    Port `Clock` z implementacją `zonedClock(APP_TIME_ZONE)` przez `Intl.DateTimeFormat.formatToParts`. Serwer w Dockerze ma UTC, a po północy czasu polskiego „dziś” z zegara serwera byłoby jeszcze wczoraj. Daty są tekstem RRRR-MM-DD, a arytmetyka idzie na północy UTC (`calendar.ts`), więc zmiana czasu nie przesuwa dni.

19. **Dlaczego przyciski stanu wysyłają stan docelowy, a nie „przełącz”?**
    Idempotencja. Dwuklik albo ponowienie po konflikcie daje ten sam wynik: przycisk „Zjedzony” wysyła `EATEN`, a gdy jest wciśnięty, `PLANNED` (`meal-state-toggles.tsx`: przyciski `submit` z `name="state"`; ten sam komponent zapisuje online przez Server Action, a offline do kolejki). Do tego `from` (stan z ekranu) pozwala odróżnić ponowienie (stan w bazie = docelowy, przechodzi) od zmiany z nieaktualnej karty (stan w bazie inny, `ConflictError`). Reguły „zjedzony tylko z przepisem, dziś i wstecz” są w `DayPlan.changeMealState`, a UI tylko je odzwierciedla przez `canMarkEaten` z DTO, bez liczenia dat w kliencie.

20. **Dlaczego w planie dnia nie ma już liczby porcji?**
    Decyzja użytkownika z 2026-12-02: plan opisuje, co ja zjem, a gotowanie na kilka osób to osobna sprawa. Posiłek = 1 porcja (`MEAL_SERVINGS` w `summarizeDay`), a porcje zostały tylko na ekranie przepisu jako kalkulator „ile przygotować”. Zmiana szła przez wszystkie warstwy: domena, core (use case, DTO), migracja usuwająca kolumnę i UI. Koszt: zapisane dni z porcjami > 1 przeliczyły się na 1 porcję ([decyzja 9](decyzje.md)).

### Współbieżność

21. **Jak radzisz sobie z równoległą edycją?**
    Optymistycznie. Agregat ma `version` (z `updatedAt`), a repozytorium robi `updateMany where { id, updatedAt: version }` i przy `count === 0` rzuca `ConflictError` z prośbą o odświeżenie. Produkt i zmiany statusu sprawdzają status, żeby równoległy zapis nie cofnął publikacji. Plan dnia ponawia konflikt raz (`changeDay`), bo jego zmiany są bezwzględne, a nie przyrostowe. Zmiana stanu posiłku dodatkowo odsyła stan z ekranu (`from`), żeby przełącznik z nieaktualnej karty nie cofnął cudzej zmiany ([przegląd](przeglad.md#współbieżność)).

22. **Jak zapewniasz, że usunięcie grupy nie zostawi przepisu bez grupy przy dwóch równoległych usunięciach?**
    `deleteIfUnused` blokuje wiersze przepisów tej grupy (`SELECT … FOR UPDATE`, w stałej kolejności, bez zakleszczeń), sprawdza sieroty i szablony, a potem usuwa. Wszystko w jednej transakcji (`prisma-recipe-group-repository.ts`).

### Testy

23. **Dlaczego bez testów?**
    To świadoma decyzja MVP (ADR 001): priorytetem było szybkie sprawdzenie przepływu z użytkownikiem. Zamiast testów każdy krok przechodził weryfikację skryptami w scratchpadzie (np. skrypt domeny stanów posiłku: 33/33 przypadków, wynik zapisany w `tasks/todo.md`) i przez Playwright na 390 px. Domena jest czysta, więc pierwsze testy w Vitest (przykłady liczbowe przeliczeń) dojdą bez przebudowy. `docs/architecture.md` („Miejsca wrażliwe”) mówi wprost, że zmiany przeliczeń wymagają testów.

### Wydania

24. **Jak wersjonujesz aplikacje w monorepo i dlaczego nie jedną wspólną wersją?**
    Każda aplikacja ma własny SemVer i `CHANGELOG.md`, bo są wdrażane jako osobne obrazy i zmieniają się niezależnie. Changesets: zmiana dostaje plik `.changeset/*.md` (aplikacja, poziom, zdanie po polsku), a `pnpm release:version` podbija wersje i dopisuje changelog. Pakiety `packages/*` są w `ignore`, bo nic nie idzie do npm. Odrzucone: git-cliff (wpisy techniczne, po angielsku) i release-please (wymaga GitHuba) ([wydania](przekrojowe/wydania.md)).

25. **Skąd aplikacja zna swoją wersję w runtime i dlaczego nie czyta `package.json` przy każdym żądaniu?**
    `next.config.ts` aplikacji woła `baseNextConfig` (`scripts/next-config-base.ts`), która czyta `version` z `package.json` tej aplikacji i ustawia `env: { APP_VERSION }`. Next podstawia tę wartość w kodzie przy `next build`, więc w runtime nie ma odczytu pliku, a w obrazie standalone nie trzeba go kopiować. Skutek: wersja jest „zamrożona” w buildzie, a w `pnpm dev` po `release:version` trzeba zrestartować serwer.

26. **Po co sprawdzanie `APP_VERSION` w Dockerfile, skoro aplikacja i tak zna wersję?**
    Aplikacja bierze wersję z `package.json`, a etykieta obrazu z argumentu builda, czyli dwa niezależne źródła. Sprawdzenie (`RUN test …` po `next build`) gwarantuje, że etykieta nie kłamie. `unknown` (zwykły `docker compose build`) przechodzi, więc nie wymuszam skryptu. Sprawdzenie jest po `next build`, żeby zmiana argumentu nie unieważniała cache najdroższego kroku.

27. **Jakie są słabości tego procesu wydań?**
    Wymaga dyscypliny: o changesecie łatwo zapomnieć. `release:status` to przypomnienie: nie widzi nowych plików przed `git add`, zmian tylko w `packages/*` ani zmian już zacommitowanych. Changeset tylko z pakietem po cichu niczego nie wydaje, a aplikacja z pakietem w jednym pliku daje błąd. Wersję `unknown` w etykiecie daje obejście skryptu. Changelog ma angielskie nagłówki i skrót commita. Złagodzenie: `changeset add --minor @sano/web -m …` odrzuca nazwy pakietów.

### Interfejs

28. **Dlaczego własny `Select`, skoro jest natywny `<select>`?**
    Natywna lista wygląda inaczej w każdej przeglądarce i nie da się jej ostylować pod motyw. Własna lista trzyma wzorzec WAI-ARIA select-only combobox (`use-listbox.ts`), klawiaturę jak w natywnej i ukryty `<input name>`, więc współpracuje z Server Actions przez `FormData`. Koszt: ok. 1700 linii w `packages/ui/src/select/`, własna obsługa IME, `aria-live` i fokusu zamiast darmowych zachowań przeglądarki, bez testów automatycznych ([interfejs](przekrojowe/interfejs.md)).

29. **Jak własna lista trafia do `FormData` i co z wartościami spoza opcji?**
    Przez ukryty `<input name>`. `Select` nie wysyła wartości spoza `options`, `MultiSelect` wysyła tylko wartości z `options`, w ich kolejności. Wymagane pole waliduje się przy wysyłce przed Reactem (`use-required.ts`), a wynik i tak sprawdza Server Action. Ukryty input nie emituje `change`, więc filtry w adminie wysyłają się dopiero przyciskiem. Pułapka przy polach powtarzanych w wierszach: wartość spoza opcji nie jest wysyłana, więc parowanie `getAll` po indeksie się rozjeżdża. Rozwiązanie w `product-form.tsx`: własny ukryty `<input name="measureUnitId">` w każdym wierszu, z `""` dla wartości spoza listy.

30. **Czym `Combobox` różni się od `Select` i jak szuka?**
    `Select` to „select-only combobox” (fokus na `<div role="combobox">`, nic się nie wpisuje), `Combobox` to pole tekstowe z `aria-autocomplete="list"`. Wpisany tekst zawęża listę po fragmencie `searchText ?? label`, znormalizowanym bez wielkości liter i polskich znaków (`normalize.ts`; `ł` osobno, bo NFD go nie rozkłada). Używamy go do wyboru produktu w składniku, gdzie pozycji jest dużo. Wspólna logika listy jest w `useListbox` w trybie `editable`.

31. **Jak `Combobox` radzi sobie z czytnikiem ekranu, IME i wyjściem z pola?**
    Id pozycji wynika z wartości (`optionKey`), nie z indeksu, więc po zawężeniu listy `aria-activedescendant` wskazuje właściwą pozycję. Liczbę wyników ogłasza `aria-live` („3 wyniki”, polska odmiana w `resultsLabel`), brak wyników to `role="presentation"`. Podczas kompozycji IME klawisze są ignorowane. Tab zatwierdza podświetlenie, Escape i wyjście bez podświetlenia wracają do nazwy wybranej pozycji, a pusty tekst (Enter albo wyjście) czyści wybór. Czytników (NVDA, VoiceOver) nie sprawdzano, tylko drzewo dostępności Playwright.

### Zdjęcia potraw

32. **Jak działa wgranie zdjęcia, krok po kroku?**
    Osobny formularz w adminie wysyła plik Server Action (`changeRecipeImageAction`). `SetRecipeImage` sprawdza typ i rozmiar, ładuje przepis i sprawdza regułę domeny (nie dla archiwalnego), zanim powstanie jakikolwiek plik. Potem `sharp` robi cztery wersje WebP, `S3RecipeImageStore` zapisuje je pod nowym losowym identyfikatorem, `RecipeRepository.changeImage` podmienia adres w bazie, a na końcu kasowane są stare pliki. Przy konflikcie kasowane są nowe pliki. Kolejność plik → baza → sprzątanie gwarantuje, że przepis nigdy nie wskazuje brakującego pliku, a koszt to najwyżej osierocony plik ([przepisy, UC-A13](konteksty/przepisy.md#uc-a13-dodanie-lub-podmiana-zdjęcia-potrawy), `packages/core/src/application/recipes/change-recipe-image.ts`).

33. **Dlaczego każde wgranie ma losowy identyfikator, a nie skrót treści zdjęcia?**
    Pierwsza wersja nazywała pliki skrótem treści. To samo zdjęcie wgrane drugi raz (albo równolegle w dwóch kartach) trafiało w pliki, na które już wskazywał przepis, więc sprzątanie po wgraniu (konflikt, podmiana) mogło skasować obecne zdjęcie. Wyszło to na review. Z losową nazwą (`randomBytes(8)` w `s3-recipe-image-store.ts`) sprzątanie dotyka tylko plików tego wgrania, a plik o danej nazwie nigdy się nie zmienia, więc `Cache-Control: immutable` jest bezpieczne. Koszt: to samo zdjęcie wgrane dwa razy zajmuje miejsce dwa razy (sprzątanie sierot i optymalizacja przechowywania to dług techniczny).

34. **Dlaczego `changeImage` nie zmienia wersji formularza (`updatedAt`) i jest surowym SQL?**
    Wersja przepisu (`updatedAt`) to znacznik kontroli współbieżności formularza treści. `updateMany` z Prismy ustawia `@updatedAt` automatycznie, więc wgranie zdjęcia (osobny formularz na tej samej stronie) dawałoby konflikt przy zapisie otwartego formularza treści. `PrismaRecipeRepository.changeImage` robi `UPDATE … WHERE imageUrl IS NOT DISTINCT FROM <stary adres> AND status <> 'ARCHIVED'`, czyli własną kontrolę współbieżności po adresie zdjęcia. Odwrotnie: `save` w ogóle nie zapisuje `imageUrl`, więc zapis treści ze starej karty nie cofnie nowego zdjęcia ([przepisy](konteksty/przepisy.md#zapis-przepisu-w-bazie)).

35. **Dlaczego zdjęcia idą przez Route Handler, a nie wprost z Garage albo przez `next/image`?**
    Przeglądarka nie powinna widzieć magazynu: nie trzeba wystawiać S3, konfigurować CORS ani podpisywać adresów, a w VPN z jednym użytkownikiem proxy przez aplikację wystarcza. Pliki idą z `immutable`, więc przeglądarka pobiera każdy raz. `next/image` odpada: wersje powstają przy wgraniu (optymalizator Next nie ma czego robić, a web potrzebowałby `sharp` i oryginału), a własny `loader` jest funkcją, której nie da się przekazać z Server Component do komponentu klienckiego. Zwykły `<img srcSet>` z `RecipePhoto` daje to samo. Pierwotny plan zakładał `next/image` z loaderem: kod i ADR 008 mówią co innego, bo okazało się niepotrzebnie skomplikowane ([interfejs](przekrojowe/interfejs.md#zdjęcie-potrawy-recipephoto)).

36. **Jak chronisz serwer przed złym plikiem i złą nazwą?**
    - Typ z `File.type` sprawdza tylko UX (komunikat w przeglądarce i use case); prawdziwy format ustala `sharp` po treści.
    - Limity: 10 MB pliku, 50 Mpx (`limitInputPixels`), żeby plik, który po rozpakowaniu zająłby gigabajty, nie zabił kontenera. Oryginał dekodowany raz, mniejsze wersje liczone z wyniku.
    - Metadane (GPS) znikają, bo `sharp` ich nie przepisuje.
    - Nazwa pliku z adresu przechodzi przez jedno wyrażenie regularne (`parseRecipeImageFileName`), więc `../` albo obcy plik z bucketu nie są dostępne (404). Odpowiedź ma `nosniff`.
    - Sekretów nie ma w kodzie: osobne klucze S3 w `.env`, web tylko do odczytu.

37. **Jak zdjęcia wpisują się w architekturę i granice modułów?**
    Porty (`RecipeImageReader`, `RecipeImageStore`) leżą wprost w `application/recipe-images.ts`, bo implementuje je `infrastructure` (Sheriff: `infrastructure` widzi tylko wspólne pliki `application/`; do tego `core:infrastructure` może importować `core:presentation`, bo nazwy plików są wspólne dla zapisu, odczytu i wyświetlania). Fasada web dostaje sam odczyt (`composition/image-storage.ts`), fasada admina odczyt, zapis i obróbkę (`admin-image-storage.ts`), więc web nie ładuje `sharp`, a jego klucz S3 nie ma prawa zapisu. Klient S3 powstaje przy pierwszym użyciu, bo `next build` nie zna sekretów ([przegląd](przeglad.md#wymagania-niefunkcjonalne)).

38. **Jak uruchamiasz magazyn zdjęć bez ręcznej konfiguracji?**
    W Compose są dwie usługi: `garage` (obraz bez powłoki, `--single-node`, ustawia sam układ węzła) i jednorazowy `garage-init` (obraz z `curl`, skrypt `docker/garage/init.sh`, idempotentny), który przez API administracyjne zakłada bucket i importuje dwa klucze z `.env`. Klucze są importowane, a nie generowane w Garage, żeby ich wartości były w `.env` i przetrwały odtworzenie wolumenu. `pnpm storage:env` dopisuje brakujące sekrety (losowe, istniejących nie zmienia ani nie wypisuje), wołają go `pnpm db:up` i `pnpm docker:up`. Web i admin startują dopiero po zakończeniu `garage-init`. Pułapka: zmiana sekretu istniejącego klucza nie dociera do Garage (`SignatureDoesNotMatch`), trzeba nowego ID klucza (ADR 008).

### PWA i brak sieci

39. **Jak działa service worker w Sano i co cache'uje?**
    Ręczny plik `apps/web/public/sw.js` (ADR 009). Nawigacje zawsze idą do sieci (`networkOrOffline`), więc zwykłe strony nigdy nie są nieaktualne. Cache'uje tylko stronę `/offline` z jej zasobami (pliki `/_next/static/` z jej HTML, fonty z `url()` w CSS, ikony). Gdy sieci brak, podaje `/offline` pod tym samym adresem. Pliki `/_next/static/` i `/icons/` podaje z cache, jeśli tam są, a Server Actions i inne żądania POST pomija.

40. **Co SW uznaje za „brak sieci”?**
    Błąd `fetch`, brak nagłówków odpowiedzi w 10 s (`NETWORK_TIMEOUT_MS`, bo uśpiony serwer trzymałby telefon do timeoutu TCP) i statusy 502/503/504 (odpowiedź `tailscale serve`, gdy kontener web nie działa). Timer kasowany jest po nagłówkach, bo strony z Cache Components dosyłają treść strumieniem i przerwanie w trakcie uciąłoby stronę.

41. **Jak SW dostaje nową wersję i po co nazwa cache `sano-web-<wersja>-<build>`?**
    Rejestracja używa adresu `/sw.js?v=<APP_VERSION>-<APP_BUILD_ID>` z `updateViaCache: "none"`, a `/sw.js` ma `Cache-Control: no-cache` (`next.config.ts`). `APP_BUILD_ID` to czas builda w base36, ustawiany raz w `process.env`, żeby procesy robocze builda dostały tę samą wartość. Każdy build = nowy adres SW, więc nowy `install` (świeża strona offline i ikony), `skipWaiting` i `clients.claim` przejmują karty od razu, a `activate` kasuje cache z innym sufiksem. Ceną jest ponowne pobranie strony offline po każdym wdrożeniu.

42. **Dlaczego strona `/offline` musi być statyczna i czemu HTML trafia do cache na końcu?**
    Jej HTML jest zapisywany raz na build, więc nie może czytać bazy, ciasteczek ani `connection()`. Zapis na końcu (`precacheOfflinePage`) gwarantuje, że nieudana instalacja (np. brak pliku CSS) nie zostawi strony bez stylów i skryptów: zamiast niej zostaje poprzedni SW.

43. **Co zrobisz, gdy SW zacznie psuć aplikację?**
    Wyłącznik awaryjny: podmieniam `sw.js` na wersję, która w `activate` usuwa cache i woła `self.registration.unregister()`. Nie ma innej drogi, bo SW kontroluje nawigacje, a przeglądarka i tak sprawdza nowy `sw.js` bez cache HTTP. W `next dev` rejestracja sama wyrejestrowuje stary SW (`service-worker-registration.tsx`).

44. **Dlaczego ręczny SW, a nie Serwist, i dlaczego nie cache'ujesz stron?**
    Przy tym zakresie SW to kilkadziesiąt linii, a `@serwist/next` jest pluginem webpacka (Next 16 używa Turbopacka), `@serwist/turbopack` jest nowy. Cache stron (network-first) pokazywałby nieaktualny plan bez informacji o tym, więc dane offline trzyma strona w IndexedDB (migawka z datą i kolejka zmian, ADR 011, pytania 68–75). Kolejka serwistowa powtarzałaby żądania HTTP, a Server Actions mają identyfikatory zależne od builda.

45. **Jak działa HTTPS i dlaczego ciasteczka nie mają `Secure`?**
    `tailscale serve` na hoście (`scripts/https-serve.sh`, `pnpm https:serve`) wystawia web na 443 → 7410 i admina na 8443 → 7411 z certyfikatem Let's Encrypt od Tailscale, tylko w tailnecie. Proxy przekazuje HTTP na `127.0.0.1`, a Server Actions działają bez `allowedOrigins`. Ciasteczko `sano-profile` nie ma `Secure` świadomie, żeby dostęp po HTTP w LAN (porty 7410 i 7411) dalej działał. Ryzyko: admin bez logowania jest osiągalny pod `:8443` z całego tailnetu, więc trzeba go ograniczyć ACL-em.

46. **Skąd wzięły się ikony i jak je odtworzyć?**
    Jedno źródło `app/icon.svg`, a `pnpm pwa:icons` (`apps/web/scripts/pwa-icons.mts`, `sharp`) generuje PNG 192/512, `apple-icon.png` i `favicon.ico` (ICO składany ręcznie z PNG-ów, z kanałem alfa, bo inaczej dekoder Next go odrzuca). Wynik jest w repo, build ikon nie generuje. `sharp` jest devDependency web, żeby nie zmieniał rozwiązania `next` w innych pakietach.

47. **Co dokładnie jest zapisane w telefonie i gdzie?**
    W IndexedDB `sano-offline` są dwa magazyny: `snapshots` (migawka profilu: `OfflineSnapshotDto` z 14 dniami planu, przepisami z planu i list, listami zakupów, `fetchedAt`) i `outbox` (kolejka zmian). W `localStorage` leży id profilu dla widoku offline (`sano-offline-profile`, bo ciasteczko jest `httpOnly`) i komunikaty o niezapisanych zmianach (`sano-offline-problems`). Własny wrapper: `apps/web/src/features/offline/store.ts`. Wersja formatu danych to `OFFLINE_SCHEMA_VERSION`, a niezgodna migawka jest pobierana od nowa.

48. **Jak widok offline dostaje się na ekran, skoro `/offline` jest statyczna?**
    SW podaje zapisany HTML `/offline` pod adresem, o który prosił użytkownik. `OfflineApp` jest komponentem klienckim, czyta `location.pathname` (`useSyncExternalStore` w `offline-location.ts`, na serwerze `null`) i rysuje `/`, `/przepisy/<id>` albo `/zakupy` z migawki. Chunki widoku muszą być w HTML strony (bez `import()`), bo SW zapisuje tylko to, co w nim znajdzie.

49. **Jak ten sam widok działa online i offline bez kopiowania JSX?**
    Widoki dnia, przepisu i listy to czysta prezentacja (`DayPlanView`, `RecipeView`, `ShoppingListView`) z DTO, callbackami i slotami. Online opakowują je Server Components i Server Actions (`online-day-plan.tsx`, `recipe-details.tsx`, `online-shopping-list.tsx`), offline klient z migawką (`offline-day.tsx` itd.). Link to `AppLink`: bez providera zwykły `next/link`, w widoku offline `history.pushState`, bo `next/link` próbowałby pobrać dane strony z serwera.

50. **Jak liczysz porcje i sumy dnia bez serwera?**
    Domena działa w przeglądarce przez wejście `@sano/core/offline` (bez `server-only`): `offlineRecipeDetails` odtwarza `Recipe` i `Product` z JSON-a i woła `scaleRecipe`, a `withOfflineChanges` po zmianie stanu liczy sumy dnia tą samą `totalsByState` co serwer. Zaokrąglenia robi `@sano/core/format`. Reguły przeliczeń dalej są tylko w `packages/domain`.

51. **Dlaczego kolejka zapisuje stan docelowy, a nie żądanie HTTP?**
    Wpis ma `{ date, position, state, from, profileVersion }` albo `{ listId, productId, checked }`. Kolejna zmiana tego samego klucza zastępuje wpis, a powrót do stanu z migawki go usuwa, więc do serwera idzie to, co użytkownik chce mieć na końcu. Zmiana jest bezwzględna, więc powtórzenie jest bezpieczne, a konflikt wynika z `from` (jak przy dwóch kartach). Server Actions mają identyfikatory zależne od builda, więc kolejka żądań by nie przetrwała nowej wersji.

52. **Dlaczego synchronizacja idzie Route Handlerem, a nie Server Action ani Background Sync?**
    Background Sync nie działa w Safari na iOS, więc wysyła strona (start, `online`, `visibilitychange`). Server Action trafia do strony pod bieżącym adresem, a widok offline działa pod dowolnym adresem, więc użyto `POST /offline/zmiany` (`changes-response.ts`). Profil jest z ciasteczka, `profileId` z ciała tylko go potwierdza (409 przy innym), ciało to tylko `application/json` (preflight CORS blokuje obcy origin) do 256 KB.

53. **Co robi `offline.sync` i jak mapuje błędy?**
    `SyncOfflineChanges` waliduje każdy wpis zodem osobno i woła `day.changeState` albo `shopping.setChecked`. `ConflictError` przy stanie posiłku to `conflict`, przy odhaczeniu `retry` (kolizja wersji listy, wpis zostaje). `NotFoundError`, `DomainError`, `ValidationError` i `ZodError` to `rejected` z komunikatem. Inny błąd (baza) przerywa żądanie, a klient zostawia kolejkę. Serwer nie ma więc nowej drogi zapisu: reguły, uprawnienia i sygnał SSE są te same.

54. **Po co Web Locks i `staleAt`?**
    Dwie karty z tymi samymi wpisami dawałyby fałszywe konflikty (druga ma już nieaktualne `from`), więc `syncOutbox` bierze blokadę `sano-offline-sync`. `staleAt` oznacza migawkę, w którą naniesiono zapisane zmiany, ale reszta danych może być starsza: pobiera się od razu, a wolniejsze pobranie sprzed wysyłki jej nie nadpisze (`writeSnapshot` porównuje `fetchedAt` i chwilę żądania).

### Sekcje przepisu

47. **Jak zamodelowałeś sekcje (sos, dip) w domenie i w bazie?**
    W domenie `Recipe` ma `ingredients` i `steps` części głównej oraz `sections: RecipeSection[]` (id, nazwa, składniki, kroki) (`packages/domain/src/recipes/recipe.ts`). `allIngredients()` daje składniki wszystkich części, z niego liczy się makro i produkty do wczytania. W bazie to tabela `RecipeSection` i opcjonalne `RecipeIngredient.sectionId` (null = część główna), bez osobnej tabeli składników sekcji. Dzięki temu przepis bez sekcji działa jak dawniej, a migracja `20261210120000_recipe_sections` niczego nie przepisuje.

48. **Dlaczego w bazie jest złożony klucz obcy i indeks częściowy?**
    Składnik wskazuje sekcję kluczem `(sectionId, recipeId)` do `RecipeSection(id, recipeId)`: baza nie pozwoli przypiąć składnika do sekcji innego przepisu. Przy `sectionId = NULL` Postgres klucza nie sprawdza (MATCH SIMPLE), więc część główna działa. Z tego samego powodu `@@unique([recipeId, sectionId, productId])` nie łapie powtórzeń w części głównej (NULL ≠ NULL). Łata to indeks częściowy `WHERE "sectionId" IS NULL` (preview Prisma `partialIndexes`). Reguła „produkt raz w części” jest też w domenie (`validIngredients`), baza to druga linia obrony ([przepisy](konteksty/przepisy.md#zapis-przepisu-w-bazie)).

49. **Jak pilnujesz, że archiwalny produkt nie „rozleje się” do nowej sekcji, skoro sekcje dostają nowe id przy każdym zapisie?**
    `checkRecipeProducts` liczy role produktów w obrębie części i wiąże sekcję z zapisaną wersją po nazwie bez rozróżniania wielkości liter (`allParts`, klucz `main` albo `section:<nazwa>`). Sekcja przemianowana albo nowa nie ma poprzedniej wersji, więc jej produkty muszą być opublikowane. Alternatywa, trwałe id sekcji z formularza, wymagałaby przenoszenia id przez ukryte pola i obsługi ich podmiany.

50. **Jak formularz admina wysyła sekcje i co, gdy pole zniknie z żądania?**
    Zagnieżdżone listy idą jako JSON w ukrytych polach `ingredients` i `sections` (`actions.ts#parseJsonList`), bo `FormData` nie niesie zagnieżdżeń. Brak pola albo zepsuty JSON to `ValidationError`, nie pusta lista: zapis zastępuje składniki i sekcje w całości, więc pusta lista skasowałaby dane. Ścieżki błędów (`sections.1.ingredients.0.productId`) wracają do formularza i trafiają do właściwego wiersza.

### Odwołania do składników w krokach

51. **Jak zapisujesz odwołanie do składnika w kroku i dlaczego znacznikiem w tekście?**
    Krok zostaje zwykłym tekstem (`String[]`), a odwołanie to znacznik `{{p:<produkt>[@<sekcja>][|<gramy>]}}` (`packages/domain/src/recipes/recipe-step.ts`, `parseStep`, `stepToText`). Znacznik wskazuje parę (część, produkt), bo id wierszy składników zmieniają się przy każdym zapisie (nowe id przy „usuń i wstaw”), więc wiązanie z wierszem by nie przetrwało. Produkt jest w części najwyżej raz, więc para jest jednoznaczna. Id sekcji nadaje domena i repozytorium zapisuje je bez zmian, więc znaczniki i sekcje zmieniają się razem. Zaleta: brak migracji i nowej tabeli. Koszt: parser tekstu i zakaz zwykłych klamer w krokach ([przepisy](konteksty/przepisy.md#odwołania-do-składników-w-krokach)).

52. **Admin widzi `{Oliwa z oliwek: 5 g}`, baza `{{p:…}}`. Kto to tłumaczy i dlaczego nie domena?**
    `packages/core/src/application/recipes/step-markup.ts`: `markupToStep` przy zapisie (z `save-recipe.ts#toDetails`) i w podglądzie, `stepToMarkup` przy odczycie formularza (`admin-recipes.ts#toRecipeEditDto`). Postać z nazwami to szczegół formularza admina, a domena zna tylko identyfikatory. Plik nie ma `server-only` ani `node:*`, bo działa też w przeglądarce (podgląd). Efekt uboczny, który się opłaca: formularz zawsze pokazuje aktualne nazwy produktów i sekcji, więc ich zmiana niczego w krokach nie psuje.

53. **Jak liczysz „resztę” i pilnujesz sumy?**
    `checkStepReferences` zbiera dla każdego wiersza (część, produkt) sumę odwołań z ilością i liczbę odwołań bez ilości. Reguły: suma ≤ gramatura wiersza (z tolerancją 1e-9 na ułamki), najwyżej jedno odwołanie bez ilości i tylko gdy zostaje reszta > 0. `resolveSteps` liczy resztę jako `gramy_wiersza − suma`, nie mniej niż 0. Błąd sumy trafia do **każdego** kroku z odwołaniem do tego wiersza, bo za nadmiar mógł odpowiadać każdy z nich. Na porcjach nic nie trzeba liczyć od nowa: i reszta, i ilości skalują się tą samą proporcją, więc suma po przeliczeniu dalej równa się gramaturze składnika.

54. **Dlaczego `scaleRecipeSteps` jest osobną funkcją, a nie częścią `scaleRecipe`?**
    `scaleRecipe` liczy też plan dnia i listy, które kroków nie czytają, a odwołania nie mają makro. Kroki czyta tylko ekran przepisu i podgląd w adminie, więc `ScaledSection` nie ma już kroków, a `GetRecipeDetails` woła obie funkcje. Przeliczenie używa miary wskazanego wiersza, więc odwołanie do zamiennika pokaże miarę zamiennika. Dane odtworzone z bazy bez reguł zapisu nie wywracają ekranu: odwołanie, którego nie da się rozstrzygnąć (albo produkt spoza katalogu), po prostu znika z kroku.

55. **Jak podgląd na żywo w formularzu nie rozjeżdża się z zapisem?**
    Woła te same funkcje: `markupToStep`, `checkStepReferences`, `scaleRecipeSteps` (`previewSteps` w `packages/core/src/preview.ts`, wejście `@sano/core/preview`). Różnice są jawne: niepełne wiersze składników są pomijane (więc odwołanie do nich da „nie ma w składnikach”, jak zapis niepełnego wiersza), sekcje dostają sztuczne id w formacie UUID, a ilości są dla bazowej liczby porcji. Nazwy do rozpoznawania bierze tylko z produktów użytych w wierszach, tak jak `toDetails`. Przeliczenie jest w `useMemo`, a mapa produktów w `WeakMap`, bo liczy się przy każdym znaku.

56. **Gdzie lądują błędy odwołań i dlaczego walidacja jest w trzech miejscach?**
    W `toDetails` (`save-recipe.ts`): najpierw błędy składni z `markupToStep`, potem reguły z `checkStepReferences`, wszystko jako `ValidationError` ze ścieżkami `steps.N` i `sections.S.steps.N`, więc komunikat trafia pod konkretny krok (pierwszy błąd na ścieżce wygrywa, `??=`). Gdyby je pominąć, `Recipe.create` rzuciłby ogólny `DomainError`, bo `validDetails` woła `checkStepReferences` jeszcze raz (także dla szkicu: to spójność danych, nie kompletność). Trzecie miejsce to podgląd, ten sam kod na żywo. Nazwa „Główna” jest zarezerwowana w zod (`recipe-input.ts`) i w domenie (`validSections`), bo inaczej `{Główna / X}` byłoby dwuznaczne.

57. **Co się dzieje z odwołaniami, gdy admin zmieni nazwę sekcji w formularzu?**
    `renameSection` w `recipe-form.tsx` przepisuje `{Stara / …}` na `{Nowa / …}` we wszystkich krokach (`renamePartInMarkup`, bez rozróżniania wielkości liter, `$` w nazwie nie jest wzorcem), żeby odwołanie nie wskazało innej części ani niczego. Pomija nazwę pustą, zajętą i „Główna”: odwołania zostają przy ostatniej jednoznacznej nazwie (`markupName`), więc pisanie nazwy litera po literze nic nie gubi. Edytor kroków trzyma własny stan wierszy, więc po przepisaniu dostaje nowy `key` (`stepsRevision`) i startuje od nowa. Na zapisie id sekcji i tak są nowe, ale znaczniki powstają dopiero po ich nadaniu, więc się zgadzają.

### Linki do słowników z formularzy

1. **Dlaczego link do słownika otwiera się w nowej karcie, a lista odświeża się sama?**
   Przejście w tej samej karcie gubiło niezapisane pola formularza. `DictionaryLink` otwiera słownik w nowej karcie, a `useDictionaryOnReturn` po powrocie (`visibilitychange`, `focus`) woła Server Action tylko do odczytu (`loadMeasureUnitsAction`, `loadRecipeOptionsAction`) i podmienia samą listę. Pola, klucz i `version` zostają, więc cudza zmiana przepisu nadal kończy się konfliktem przy zapisie (`apps/admin/src/features/forms/dictionary-link.tsx`, [interfejs](przekrojowe/interfejs.md#linki-do-słowników-z-formularzy-admina)).

2. **Po co flaga `dictionaryOpened` i okno 1000 ms?**
   Bez flagi każde przełączenie okien wołałoby serwer, a zapis zaraz po powrocie czekałby w kolejce Server Actions na zbędny odczyt. Powrót do karty wysyła `visibilitychange` i `focus` naraz, więc `RETURN_DEDUPE_MS` zostawia jeden odczyt.

3. **Co się stanie z produktem wybranym w składniku, gdy ktoś zarchiwizuje go w drugiej karcie?**
   `keepMissingProducts` zostawia go na liście jako niewybieralny, wiersz dalej go pokazuje, a zapis zgłosi błąd przy polu (`recipe-form.tsx`).

### Lista zakupów i odświeżanie na żywo

58. **Dlaczego pozycje listy zakupów liczysz przy odczycie, a nie zapisujesz?**
    Plan się zmienia, a zapisana kopia pozycji rozjeżdżałaby się z nim i każdą poprawkę trzeba by przenosić ręcznie. Zapisuję tylko decyzje użytkownika: dni, ręczne porcje, odhaczenia i udostępnienia (`ShoppingList`, cztery tabele). Pozycje liczy czysta funkcja domeny `buildShoppingList` z planu właściciela, `scaleRecipe` na 1 porcję razy porcje do kupienia. Koszt: każdy odczyt ładuje plany, przepisy i produkty (najwyżej 14 dni × 8 posiłków, jeden odczyt na każde z nich) ([planowanie](konteksty/planowanie.md#pozycje-listy-zakupów-przeliczenie-i-przykład), ADR 010 pkt 2).

59. **Jak sprawdzasz uprawnienia do listy i dlaczego nie w Server Action?**
    Server Action to publiczny `POST`, więc nie można ufać formularzowi. Akcja bierze profil z ciasteczka (`actions.ts#actor`), nigdy z pola, i przekazuje go do use case'u jako `profileId`. Uprawnienia sprawdza agregat: `accessFor` zwraca `OWNER`, `SHARED` albo `NONE`, a `require` rzuca `DomainError` (np. „Dni listy zmienia tylko jej właściciel”). Lista niedostępna dla profilu jest dla niego nieistniejąca (`NotFoundError` z `findAccessible`), więc odpowiedź nie zdradza, że lista istnieje. Po dodaniu logowania zmieni się tylko źródło profilu (sesja zamiast ciasteczka) ([lessons 2026-12-14](../../tasks/lessons.md), ADR 010 pkt 4).

60. **Dlaczego SSE, a nie WebSocket albo odpytywanie?**
    Kanał jest potrzebny tylko w jedną stronę: zmiany idą Server Actions, a serwer tylko mówi „odśwież”. Route Handlery Next nie obsługują WebSocketów (trzeba by własnego serwera Node zamiast `server.js` ze standalone albo osobnej usługi), a odpytywanie co kilka sekund obciąża serwer także wtedy, gdy nic się nie zmienia, i daje opóźnienie. Zdarzenie nie niesie danych: strona robi `router.refresh()` i czyta listę od nowa przez use case, z kontrolą dostępu (`features/shopping-list/events-stream.ts`, `live-refresh.tsx`, ADR 010 pkt 6).

61. **Dlaczego Postgres `LISTEN/NOTIFY`, a nie zdarzenia w pamięci procesu?**
    Pamięć procesu nie działa między procesami: Docker i `pnpm dev` na tej samej bazie albo kilka instancji web nie widziałyby swoich zmian. Baza jest już wspólna dla wszystkich, więc służy jako szyna (`PostgresShoppingListEvents`). Wysyłka to `pg_notify` przez Prisma po udanym zapisie, a słuchanie to jedno osobne połączenie `pg` na proces, bo `LISTEN` wymaga połączenia, które nie wraca do puli. Otwieram je leniwie przy pierwszym subskrybencie, więc `next build` i strony bez listy go nie potrzebują.

62. **Co się dzieje, gdy połączenie słuchacza do bazy się zerwie?**
    `onLost` czyści klienta i planuje ponowne łączenie z przerwami 2, 4, 8, 15, potem 30 s, dopóki ktoś słucha. Po udanym połączeniu `notifyAll` wysyła sygnał wszystkim subskrybentom, bo zdarzenia z przerwy mogły przepaść, a strony odświeżają się też po ponownym otwarciu `EventSource` (`live-refresh.tsx`). Subskrybent, dla którego nie udało się połączyć, jest wypisywany, więc nie zostaje w pamięci. Błąd wysyłki powiadomienia jest tylko logowany (`publishAfterSave`), bo zapis już się udał.

63. **Po co `origin` w powiadomieniach?**
    Akcja zmieniająca listę i tak robi `refresh()` w swojej karcie. Gdyby strumień tej samej karty też dostał sygnał, każda zmiana dawałaby dwa pełne odświeżenia. Karta ma identyfikator (`TabOriginProvider`), formularze wysyłają go w `origin`, powiadomienie niesie go w treści (`<profileId>|<origin>`), a strumień z `?karta=` równym `origin` pomija sygnał. Inne karty, także tego samego profilu, odświeżają się normalnie. Identyfikator powstaje po montażu, bo render serwera i hydratacja muszą być takie same, i bez `crypto.randomUUID`, które wymaga HTTPS.

64. **Dlaczego klucz powiadomień to profil, a nie lista?**
    Lista liczy się z planu właściciela, więc zapis listy i zapis planu dnia właściciela mają ten sam skutek i ten sam sygnał (`changeDay` woła `publishAfterSave`). Odbiorca udostępnienia dostaje sygnał na własnym kanale, gdy listę dostał albo stracił. `WatchShoppingLists` słucha własnego kanału i kanałów właścicieli list udostępnionych, a sygnał na własnym kanale najpierw przelicza, których właścicieli słuchać (nowa subskrypcja przed wypisaniem starej), więc pierwsze udostępnienie też dociera na żywo.

65. **Jak radzisz sobie z dwiema osobami odhaczającymi naraz?**
    Wersja listy to `updatedAt`, a zapis robi `updateMany where { id, updatedAt }` (`bumpVersion`). Zmiany są bezwzględne („produkt zaznaczony”, „3 porcje”), więc `changeList` ponawia pierwszy `ConflictError` raz na świeżym stanie i zmiana drugiej osoby się nie gubi. Po drugim konflikcie jest komunikat „Lista zakupów zmieniła się w międzyczasie. Odśwież stronę.”. Dzieci listy (porcje, odhaczenia, udostępnienia) zastępuję w całości w transakcji, bo są małe. Odhaczenie jest optymistyczne w UI (`useOptimistic`), a po błędzie wraca stan z serwera.

66. **Czemu miara domowa na liście bywa zaokrąglona, a gramy nie?**
    Domena liczy ilość miary bez zaokrągleń (`measureQuantity = gramy / waga miary`), a zaokrągla dopiero wyświetlanie: `formatIngredientAmount` z `@sano/core/format`, to samo co na ekranie przepisu. Gramy są całe, a miara do 0,5 i nie mniej niż 0,5 (`formatMeasure`), więc 240 g kaszy przy szklance 180 g to „1,5 x szklanka (240 g)”. Miara jest tylko wtedy, gdy wszystkie wiersze produktu mają tę samą, inaczej same gramy.

67. **Dlaczego dolne menu jest w grupie tras `(app)`, a nie warunkiem w root layoucie?**
    Menu zależy od ciasteczka profilu, a odczyt ciasteczka w root layoucie czyniłby dynamiczną każdą trasę, także `/offline`, którą service worker zapisuje raz na build (ADR 009). Grupa `(app)` (`apps/web/src/app/(app)/layout.tsx`) nie zmienia adresów, a `/offline` i `/zdjecia` zostają poza nią, więc `/offline` jest znów ○ Static. `MainNavigation` czyta ciasteczko w `<Suspense fallback={null}>`, żeby reszta strony mogła się prerenderować (PPR) i nic nie migało w miejscu menu. Konsekwencja: layout nie renderuje się ponownie przy nawigacji klienckiej, więc menu zmienia się tylko po `redirect()`/`refresh()` w akcjach profilu. Błąd odczytu profilu tylko loguje i ukrywa menu, bo menu to dodatek.

## Ćwiczenia do nauki

### Przepisy i katalog

1. Otwórz `packages/domain/src/recipes/portion-calculator.ts` i policz ręcznie „Owsiankę bananową” z seeda dla 2 porcji. Podaj gramy, ilość miar i kcal na porcję. Potem sprawdź na `/przepisy/<id>?porcje=2`, czy liczby się zgadzają po zaokrągleniu.
2. Otwórz `packages/domain/src/recipes/recipe-products.ts#checkRecipeProducts` i wyjaśnij, dlaczego zarchiwizowany produkt może zostać jako składnik przy edycji, ale nie może trafić jako zamiennik pod inny składnik. Podaj komunikat dla tego drugiego przypadku.
3. Prześledź usunięcie grupy „Do 450 kcal” po seedzie. Które przepisy i który profil zablokują usunięcie i jaki dokładnie komunikat zobaczy admin? (`DeleteRecipeGroup`, `deleteIfUnused`.)
4. Zamień w ustawieniach próg zamienników na 9% i otwórz „Jajecznicę ze szpinakiem i pomidorem” w adminie. Przewidź treść ostrzeżenia przy chlebie bezglutenowym, zanim je zobaczysz ([przepisy](konteksty/przepisy.md#ostrzeżenie-kcal-zamiennika-nie-blokuje-zapisu)).
5. Otwórz `apps/web/src/features/recipes/servings-stepper.tsx`. Kiedy widać „Zalecana liczba porcji: N”, czy znika po kliknięciu „−” i dlaczego zastąpiła „Przepis bazowo”? Sprawdź na przepisie z `baseServings` > 1.
6. Otwórz `apps/admin/src/features/products/product-form.tsx` (wiersz miary) i `apps/admin/src/features/products/actions.ts` (`formData.getAll("measureUnitId")`). Przewidź, co się stanie z parowaniem miar, gdyby ukryty input zastąpić atrybutem `name` na `Select`, a miara w drugim wierszu została usunięta ze słownika. Sprawdź, jaką wartość wyśle wiersz teraz i jaki komunikat zobaczy admin.

### Planowanie

7. Prześledź, co się stanie, gdy w dwóch kartach naraz klikniesz „Pomiń” przy różnych posiłkach w tym samym niezapisanym dniu. Wskaż w `packages/core/src/application/meal-planning/day-plan.ts#changeDay` i `prisma-day-plan-repository.ts#save`, który zapis wygra, dlaczego użytkownik nie zobaczy błędu i czy oba posiłki będą pominięte. Potem ten sam scenariusz, ale karta A kliknie „Zjedzony”, a karta B (nieodświeżona) „Pomiń” przy **tym samym** posiłku: jaki komunikat zobaczy B i ile razy `changeDay` wywoła funkcję zmiany?
8. Wyjaśnij na podstawie `ResolveDay` i `selectDayAction`, co zobaczy użytkownik, który wieczorem wybrał piątek, a otworzył aplikację rano następnego dnia. Dlaczego „dziś” usuwa ciasteczko zamiast je zapisać?
9. W `packages/domain/src/meal-planning/kcal-goal.ts` wyjaśnij, dlaczego dla 1999,5 kcal przy celu 2000 status to `MET`, a dla 2000,5 to `OVER`. Jak wiąże się to z `formatKcal`?
10. Otwórz `DayPlan.restore` i `DayPlan.create` w `packages/domain/src/meal-planning/day-plan.ts`. Odpowiedz: co zobaczy użytkownik i co trafi do bazy, gdy w zapisanym dniu jakiś posiłek ma w bazie `state = EATEN` i `recipeId = null`, a użytkownik kliknie „Pomiń” przy innym posiłku? Czy w obecnym kodzie da się dojść do takiego stanu bez ręcznego wpisu w bazie? (Wskazówka: kto może usunąć przepis i jakiego statusu, `onDelete: SetNull` na `MealSlot.recipeId`.)
11. Otwórz `apps/web/src/features/day-plan/meal-state-toggles.tsx`. Wyjaśnij, dlaczego zablokowany „Zjedzony” ma `aria-disabled` i `onClick` z `preventDefault`, a nie `disabled`, i co się stanie, gdy ktoś wyśle ten formularz z wyłączonym JS w przyszłym dniu (który komunikat, z której warstwy).

### Wydania

12. Otwórz `.changeset/config.json` i `Dockerfile` (etap `build`). Wyjaśnij: (a) co się stanie, gdy dodasz `.changeset/<nazwa>.md` z `"@sano/core": minor` i `"@sano/web": patch` naraz, (b) dlaczego `RUN test "${APP_VERSION}" = …` stoi po `pnpm --filter … build`, a nie przed, (c) jaką wersję pokaże `/profil` i jaką etykietę będzie miał obraz po zwykłym `docker compose up --build`.

### Interfejs

13. Otwórz `packages/ui/src/select/multi-select.tsx` i `apps/admin/src/features/ui-showcase/select-showcase.tsx`. Przewidź, co trafi do `FormData` (`getAll`), gdy `defaultValue` zawiera wartość nieobecną w `options`, a potem sprawdź na `/komponenty` w sekcji „Przypadki brzegowe”. Dlaczego ukryty input nie wystarcza do auto-wysyłki filtra?
14. Otwórz `packages/ui/src/select/use-required.ts` i sekcję „Pole wymagane” na `/komponenty`. Wyjaśnij, dlaczego nasłuch walidujący jest w fazie capture, a `stopPropagation` w zwykłym nasłuchu (i czemu nie w capture), jak to zatrzymuje `submitWithoutReset` i `<form action>` oraz co się stanie przy wysyłce przed hydratacją. Potem w `apps/admin/src/features/recipes/recipe-form.tsx` i `recipe-input.ts` ustal, skąd pochodzi komunikat „Wybierz co najmniej jedną grupę”, który admin widzi z JS i bez JS.
15. Otwórz `packages/ui/src/select/combobox.tsx` i `normalize.ts`. Przewidź, co zobaczy użytkownik, który w polu produktu z wybranym „Jogurtem naturalnym” zaznaczy tekst, skasuje go i kliknie poza pole; co, gdy wpisze „xyz” i naciśnie Enter; co, gdy wpisze „nat” i naciśnie Tab. Potem sprawdź na `/komponenty`, w sekcji „Lista z wyszukiwaniem (Combobox)”, i wyjaśnij rolę `searchText` w `ingredients-editor.tsx`.

### Granice modułów

16. Dodaj w `packages/domain/src/settings/` import z `../catalog/` (np. typu produktu) i uruchom `pnpm --filter @sano/domain lint`. Odczytaj błąd Sheriffa i wskaż w `sheriff.config.ts#contextRules`, dlaczego `settings` widzi tylko `shared`. Gdzie byś dopisał dozwoloną zależność i dlaczego nie wyłączasz reguły komentarzem w kodzie (ADR 007 pkt 4)? Potem dodaj w `packages/core/src/application/catalog/` import z `../../infrastructure/` i ustal, która reguła (Sheriff czy `no-restricted-imports`) go zatrzyma. Na koniec w `packages/domain/src/` dodaj `import { prisma } from "@sano/db"` i wyjaśnij, czemu zatrzymuje to `packages/domain/eslint.config.mjs`, a nie Sheriff.

### Zdjęcia

17. Otwórz `packages/core/src/application/recipes/change-recipe-image.ts#SetRecipeImage`. Prześledź, co zostanie w magazynie i w bazie, gdy (a) zapis jednego z czterech plików się nie uda, (b) `changeImage` zgłosi konflikt, bo w drugiej karcie podmieniono zdjęcie, (c) usunięcie starych plików się nie uda. Dla każdego przypadku podaj, czy przepis wskazuje istniejący plik i które pliki są osierocone.
18. Otwórz `packages/core/src/infrastructure/prisma/prisma-recipe-repository.ts#changeImage` i `save`. Wyjaśnij, co by się stało z formularzem treści otwartym obok formularza zdjęcia, gdyby `changeImage` używał `prisma.recipe.updateMany` zamiast surowego SQL, i czemu `save` nie zapisuje `imageUrl`. Przewidź wynik: otwierasz przepis w dwóch kartach, w kartce A wgrywasz zdjęcie, w karcie B zapisujesz zmianę nazwy.
19. Otwórz `packages/core/src/presentation/recipe-image.ts` i policz: jak z adresu `/zdjecia/<uuid>-<16 znaków>.webp` powstają adresy miniatury i szerokości 480 i 960 (`recipeImageVariantSrc`)? Które z nazw `parseRecipeImageFileName` odrzuci: `../x.webp`, `<uuid>-<id>_1600w.webp`, `<uuid>-<id>_192x192.WEBP`, `<uuid>-<id>_480w.webp`? Sprawdź w przeglądarce, co zwróci `/zdjecia/…` dla każdej z nich (200 albo 404) i co dostanie `<img>` z `RecipePhoto`, gdy adres w bazie jest spoza schematu.
20. Otwórz `docker/garage/init.sh`, `docker-compose.yml` i `scripts/storage-env.sh`. Wyjaśnij, co się stanie, gdy: (a) usuniesz wolumen `garage-data` i uruchomisz `pnpm docker:up`, (b) zmienisz `S3_WEB_SECRET_ACCESS_KEY` w `.env` i zrestartujesz, (c) wywołasz `pnpm db:up` na świeżym klonie bez `.env`. Dlaczego `pnpm db:up` czeka na `garage-init`?
21. Dodaj w `packages/core/src/infrastructure/storage/s3-recipe-image-reader.ts` import z `../../application/recipes/change-recipe-image` i uruchom `pnpm --filter @sano/core lint`. Którą regułę Sheriffa (`sheriff.config.ts`, tag `core:infrastructure`) naruszasz i czemu port `RecipeImageStore` leży w `application/recipe-images.ts`, a nie w `application/recipes/`?

### PWA i brak sieci

22. Otwórz `apps/web/public/sw.js` (`networkOrOffline`) i `apps/web/src/app/offline/page.tsx`. Prześledź, co zobaczy użytkownik, który w zainstalowanej aplikacji otwiera `/przepisy/<id>`, gdy (a) telefon jest w trybie samolotowym, (b) kontener `web` jest zatrzymany, a `tailscale serve` działa, (c) serwer odpowiada po 15 s. Co zrobi „Spróbuj ponownie” w każdym z tych przypadków i dlaczego wystarczy `location.reload()`? Odpowiedz osobno dla telefonu z migawką (co pokaże `OfflineApp` pod adresem `/przepisy/<id>`) i bez niej.
23. Otwórz `apps/web/next.config.ts` i `apps/web/src/features/pwa/service-worker-registration.tsx`. Wyjaśnij, co się stanie na telefonie po `pnpm docker:up` bez podbicia wersji, dlaczego `SANO_BUILD_ID` jest ustawiane przez `??=` w `process.env`, a nie zwykłą stałą, i co zmieni się, gdy usuniesz nagłówek `Cache-Control: no-cache` dla `/sw.js`.
24. Otwórz `apps/web/public/sw.js#precacheOfflinePage`. Przewidź, co zostanie w cache, gdy font z `url()` w CSS zwróci 404, i dlaczego `cache.put(OFFLINE_URL, page)` jest ostatnie. Następnie uruchom `pnpm --filter @sano/web build && pnpm --filter @sano/web start`, otwórz Application → Cache Storage i porównaj listę z tym, co wynika z kodu.
25. Otwórz `scripts/https-serve.sh`. Wyjaśnij, skąd skrypt bierze porty, co się stanie po zmianie `WEB_PORT` w `.env`, i dlaczego `off` ma `|| true` przy każdej z dwóch komend.
26. Otwórz `apps/web/src/features/offline/outbox.ts#queueMealState` i `store.ts#replaceChange`. Przewidź, co będzie w magazynie `outbox` po kolei: (a) „Zjedzony” przy posiłku zaplanowanym, (b) „Pomiń” tego samego posiłku, (c) „Pomiń” jeszcze raz (cofnięcie). Jaki `from` ma wpis i dlaczego tylko jeden wpis na posiłek?
27. Prześledź, co się stanie, gdy offline klikniesz „Zjedzony” w poniedziałek, a w poniedziałek w nocy ktoś na drugim telefonie oznaczy ten posiłek jako pominięty. Wskaż w `packages/core/src/application/meal-planning/day-plan.ts#ChangeMealState` warunek konfliktu, wynik `conflict` w `offline.ts#SyncOfflineChanges`, a w `features/offline/sync.ts#settle` dokładny komunikat i miejsce, gdzie zostaje do kliknięcia „Rozumiem”.
28. Otwórz `packages/core/src/application/meal-planning/offline-view.ts#withOfflineChanges`. Dla dnia z seeda, w którym zaplanowany jest „Obiad”, policz, jak zmienią się `planned` i `eaten` po wpisie „Pominięty” i dlaczego pasek tygodnia dostaje `plannedKcal` z `changed.planned.kcal`. Sprawdź to w `packages/domain/src/meal-planning/day-summary.ts#totalsByState`.
29. Wyślij skryptem `POST /offline/zmiany` bez ciasteczka, z ciasteczkiem innego profilu niż `profileId` w ciele, z `Content-Type: text/plain` i z jednym poprawnym wpisem oraz jednym z `kind: "x"`. Przewidź statusy i wynik, a potem porównaj z `changes-response.ts` i `offline.ts#offlineChange`.
30. Wyłącz sieć po wizycie online i otwórz `/zakupy`, a potem `/profil`. Prześledź, który komponent rysuje każdy z ekranów (`offline-app.tsx`), co robi „Spróbuj ponownie” w `OfflineBanner` i dlaczego `/profil` nie jest dostępny offline.

### Sekcje przepisu

26. Otwórz `packages/domain/src/recipes/portion-calculator.ts#scaleRecipe` i policz ręcznie „Bulgur z indykiem i cukinią” dla 1 porcji: ile kcal ma sos jogurtowy, ile cały posiłek i jak wygląda linia „Czosnek” na ekranie (`formatMeasure`, `formatGrams`). Porównaj z [planowaniem](konteksty/planowanie.md#makro-posiłku-i-dnia) i sprawdź na `/` w web po wyborze przepisu w „Obiad”.
27. Otwórz `packages/db/prisma/migrations/20261210120000_recipe_sections/migration.sql`. Wyjaśnij, po co jest indeks `RecipeIngredient_main_part_product_key` obok `RecipeIngredient_recipeId_sectionId_productId_key` i co by się stało przy jego braku, gdy admin zapisze część główną z dwoma wierszami tego samego produktu, a domenę ominie zapytanie SQL. Dlaczego składnik sekcji innego przepisu nie wejdzie do bazy?
28. Otwórz `packages/domain/src/recipes/recipe-products.ts#checkRecipeProducts`. Przewidź wynik, gdy produkt „Czosnek” został zarchiwizowany po zapisaniu przepisu i admin (a) zmienia tylko kroki przepisu z „Czosnkiem” w „Sosie jogurtowym”, (b) zmienia nazwę sekcji na „Sos czosnkowy”, (c) dodaje „Czosnek” do części głównej. Podaj komunikaty i ścieżki pól.
29. Otwórz `apps/admin/src/features/recipes/sections-editor.tsx` i `recipe-form.tsx`. Prześledź, co się stanie z podglądem makro i z JSON-em w polu `sections`, gdy usuniesz kartę sekcji, a potem zapiszesz formularz z błędem w następnej sekcji. Po co jest `staleAt` i jaką ścieżkę błędu zobaczyłby admin bez niego?
30. Otwórz `packages/core/src/application/recipes/recipe-input.ts`. Wyślij (np. skryptem) żądanie `createRecipeAction` z dwiema sekcjami „Sos” i „sos”: który błąd zwróci zod, jaką ścieżką, a który byłby w domenie (`validSections`), gdyby zod go nie złapał? Dlaczego pole `sections` nie ma `default([])`?

### Odwołania w krokach

31. Otwórz `packages/domain/src/recipes/recipe-step.ts#resolveSteps` i `portion-calculator.ts#scaleRecipeSteps`. Przewidź, co pokaże ekran „Bulgur z indykiem i cukinią” dla 5 porcji (bazowo 2, `ratio` 2,5) w krokach 2 i 3 części głównej i w kroku 2 sosu. Podaj miarę i gramy (`formatStepReference`, `formatMeasure`, `formatGrams`) i sprawdź na `/przepisy/<id>?porcje=5`. Wskazówka: oliwa w części głównej ma 10 g, w sosie 5 g, a 12,5 g wyświetla się jako „13 g”.
32. W formularzu edycji tego przepisu zmień gramy oliwy w części głównej z 10 na 4. Przewidź błędy: które kroki je dostaną, jaka ścieżka pola i jaki komunikat (`checkStepReferences`, `where` przy produkcie w kilku częściach). Dlaczego błąd jest przy kroku 2 i 3, choć krok 3 nie ma ilości? Co zmieni się przy 5 g (równo suma odwołań), a co przy 6 g?
33. Otwórz `packages/core/src/application/recipes/step-markup.ts#partWithoutLabel`. W kroku sekcji „Dip” (bez oliwy) wpisz `{Oliwa z oliwek}`, a oliwa jest w części głównej i w „Sosie jogurtowym”. Który komunikat zobaczysz? Co się zmieni, gdy oliwa będzie tylko w części głównej? Jak to samo odwołanie wygląda w kroku części głównej?
34. Otwórz `apps/admin/src/features/recipes/recipe-form.tsx#renameSection` i `step-markup.ts#renamePartInMarkup`. Prześledź, co się stanie z krokiem `{Sos jogurtowy / Oliwa z oliwek: 5}`, gdy zmienisz nazwę sekcji na „Sos”, potem na „Główna”, a na końcu skasujesz całą nazwę. Po co jest `markupName` i dlaczego edytor kroków dostaje nowy `key`?
35. Otwórz `packages/core/src/preview.ts#previewSteps` i `step-reference-picker.tsx`. Przewidź, jak zachowa się „Wstaw składnik” dla sekcji bez nazwy, a jak dla składnika dodanego bez wybranego produktu. Co zrobi pole „Ilość” przy wpisie „5 kg”, „0”, „2,5” i pustym, i co wstawi w każdym przypadku `withAmount`?
36. Otwórz `packages/domain/src/recipes/recipe-step.ts#parseStep` i `checkStepReferences`. W skrypcie (bez formularza) zbuduj przepis z krokiem zawierającym `{{p:xyz}}` i drugi z ilością zapisaną 400 cyframi. Dlaczego pierwszy jest odrzucany przy zapisie („niepoprawne odwołanie do składnika”), a drugi, choć też zepsuty, nie wywraca odczytu (`Number.isFinite` w `parseStep`)? Co zrobi `scaleRecipeSteps` z przepisem odtworzonym z bazy z odwołaniem do produktu, którego już nie ma w katalogu?

### Lista zakupów

37. Otwórz `packages/domain/src/meal-planning/shopping-list-contents.ts#buildShoppingList` i przelicz ręcznie listę z seeda dla profilu „Domowy” ([planowanie](konteksty/planowanie.md#przykład-z-seeda-lista-profilu-domowy)): ile gramów oliwy z oliwek i z których przepisów, dlaczego pozycja ma miarę „łyżeczka”, ile jest posiłków bez przepisu (21) i skąd ta liczba. Potem sprawdź na `/zakupy` po `pnpm db:seed` jako „Domowy”. Co zmieni się w kaszy bulgur, gdy klikniesz „Przywróć porcje z planu”?
38. Prześledź, co się stanie, gdy „Drugi domownik” (lista udostępniona) i „Domowy” (właściciel) odhaczą różne produkty w tej samej chwili. Wskaż w `shopping-list.ts#changeList` i `prisma-shopping-list-repository.ts#bumpVersion`, kto dostanie `ConflictError`, co zrobi use case, czy obie zmiany zostaną w bazie i ile razy zostanie wywołana funkcja zmiany. Dlaczego odhaczenie jest bezpieczne do ponowienia, a przepisanie zbioru w całości nie gubi odhaczenia drugiej osoby?
39. Prześledź sygnał „odhaczono banana” od `setShoppingCheckedAction` do odświeżenia strony u właściciela: `changeList` → `publishAfterSave` → `PostgresShoppingListEvents.publish` → `NOTIFY` → słuchacz → `WatchShoppingLists` → `events-stream.ts` → `LiveRefresh`. Dla każdej karty (inicjatora, właściciela, trzeciej karty inicjatora) napisz, czy odświeży się przez `router.refresh()` z SSE, i wskaż, która linia pomija własny sygnał.
40. Zrestartuj kontener bazy, gdy otwarta jest strona listy, i przewidź zachowanie na podstawie `postgres-shopping-list-events.ts#open`, `scheduleReconnect`, `notifyAll` i `live-refresh.tsx` (zdarzenie `open`). Co zobaczy użytkownik, gdy ktoś zmieni listę w czasie awarii? Dlaczego subskrybent, któremu nie udało się połączyć, jest wypisywany w `subscribe`?
41. Wyślij żądanie `setShoppingServingsAction` (np. w narzędziach przeglądarki) z `servings=113`, z `recipeId` przepisu, którego nie ma na liście, i z ciasteczkiem profilu, który nie ma dostępu do listy. Podaj dla każdego przypadku warstwę, która odrzuci żądanie, i komunikat (`setShoppingServingsInput`, `SetShoppingServings`, `findAccessible`). Czemu użytkownik z udostępnieniem nie zmieni dni listy, choć UI mu tej opcji nie pokazuje (`ShoppingList.changeDates`)?

### Linki do słowników

42. Otwórz `apps/admin/src/features/forms/dictionary-link.tsx` i `recipe-form.tsx#keepMissingProducts`. Przewidź, co zobaczy admin, gdy w formularzu edycji przepisu kliknie „produktach”, w nowej karcie zarchiwizuje produkt użyty w składniku, wróci do formularza i zapisze. Które zdarzenia wywołają odczyt, ile razy i co zrobi zapis? Co by się zmieniło, gdyby odświeżenie szło przez `refresh()` zamiast Server Action `load`?
