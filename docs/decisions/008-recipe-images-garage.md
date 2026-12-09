# 008. Zdjęcia potraw: Garage (S3), warianty przy uploadzie, serwowanie przez aplikacje

- Status: przyjęta
- Data: 2026-12-04

## Kontekst

Admin ma dodawać zdjęcie potrawy do przepisu, a web pokazywać je na ekranie przepisu, na liście wyboru przepisu i na karcie posiłku w planie dnia. Kolumna `Recipe.imageUrl` istniała od początku, ale nic jej nie ustawiało. Web działa na telefonie, więc zdjęcie z aparatu (kilka MB) nie może iść do przeglądarki w oryginale. Całość działa w Docker Compose na lokalnym serwerze za VPN (ADR 002), a web i admin to osobne kontenery: admin zapisuje, web tylko czyta.

## Decyzja

1. **Magazyn obiektów zgodny z S3, serwer Garage** (`dxflrs/garage`, wersja przypięta, jeden węzeł, `db_engine = "sqlite"`). Usługa `garage` w Compose, wolumeny `garage-meta` i `garage-data`. Port S3 tylko na `127.0.0.1` (dla `pnpm dev`), API administracyjne tylko w sieci Compose.
2. **Konfiguracja bez ręcznych kroków:** `garage server --single-node` sam ustawia układ węzła. Jednorazowa usługa `garage-init` (obraz z `curl`, skrypt `docker/garage/init.sh`, idempotentny) zakłada bucket i importuje dwa klucze z `.env`: admin (odczyt i zapis) i web (tylko odczyt). Klucze importujemy, a nie generujemy w Garage, żeby ich wartości były w `.env` i przetrwały odtworzenie wolumenu. Uprawnienia ustawia jawnie w obie strony (dodaje potrzebne, odbiera zbędne, np. zapis kluczowi web), a istniejącego klucza nie importuje ponownie. Brakujące wartości dopisuje `pnpm storage:env` (losowe sekrety, istniejących nie zmienia ani nie wypisuje); wołają go też `pnpm db:up` i `pnpm docker:up`.
3. **Kod rozmawia przez API S3** (`@aws-sdk/client-s3`, `forcePathStyle`, region z `garage.toml`) za portem w core. Zmiana serwera S3 to zmiana w Compose, nie w use case'ach.
4. **Warianty tworzone przy uploadzie** (`sharp` w adminie): kwadratowa miniatura 192 px oraz szerokości 480, 960 i 1600 px, WebP, z obrotem według EXIF i bez metadanych (GPS z telefonu). Oryginał dekodujemy raz (od razu do 1600 px), a mniejsze wersje liczymy z wyniku, żeby zdjęcie 50 Mpx nie zajęło kilkuset MB pamięci naraz. W bazie jest jeden adres: wersja pełna `/zdjecia/<id przepisu>-<id wgrania>.webp`. Pozostałe wersje różnią się dopiskiem w nazwie (`_192x192`, `_480w`, `_960w`), który buduje `@sano/core/format`. **Każde wgranie ma nowy losowy identyfikator** (64 bity), więc plik o danej nazwie nigdy się nie zmienia, a sprzątanie po wgraniu (błąd zapisu, konflikt, podmiana) usuwa tylko pliki tego wgrania. Pierwsza wersja miała w nazwie skrót treści: to samo zdjęcie wgrane drugi raz (także równolegle) trafiało w pliki, na które wskazywał przepis, i sprzątanie mogło je skasować. Bez migracji schematu.
5. **Przeglądarka nie łączy się z Garage.** Obie aplikacje serwują pliki przez Route Handler `/zdjecia/[plik]` z `Cache-Control: immutable`. Wyświetla je `RecipePhoto` z `@sano/ui`: zwykły `<img>` z `srcSet` (adresy wersji liczy `recipeImageSources` z `@sano/core/format`), więc przeglądarka sama wybiera wersję do szerokości ekranu. Bez `next/image`: optymalizator Next nie ma czego robić, a własny `loader` wymagałby komponentu klienckiego albo globalnego `loaderFile`. Web nie potrzebuje `sharp`.
6. **Limit Server Actions w adminie 11 MB** (`experimental.serverActions.bodySizeLimit`), bo zdjęcie do 10 MB idzie akcją formularza.

## Konsekwencje

- Dane są w dwóch miejscach: baza i bucket. Kopia zapasowa musi objąć wolumeny Garage razem z bazą (ADR 002, „Do ustalenia”).
- Zapis pliku i przepisu nie jest w jednej transakcji. Kolejność: nowe warianty → zapis przepisu → usunięcie starych. Przy awarii zostają najwyżej osierocone pliki, nigdy przepis bez pliku. Sprzątanie sierot to dług techniczny. `pnpm db:seed` czyści bazę, ale nie bucket.
- Compose wymaga sekretów Garage w `.env` także przy starcie samego Postgresa (Compose sprawdza zmienne całego pliku), stąd `storage:env` w `db:up` i `docker:up`.
- Jeden węzeł bez replikacji: awaria dysku to utrata zdjęć bez kopii zapasowej.
- Zmiana sekretu klucza S3 w `.env` nie dociera do Garage (`garage-init` nie importuje istniejącego klucza), a aplikacje dostają `SignatureDoesNotMatch`. Zmiana sekretu = nowe ID klucza (`S3_*_ACCESS_KEY_ID`) i nowy sekret; stary klucz usuwa się ręcznie (`garage key delete`).
- Przy zdjęciu węższym niż 1600 px wersje `_960w` i pełna mogą mieć tę samą, mniejszą szerokość, a `srcSet` deklaruje 960w i 1600w: przeglądarka czasem pobierze większy plik, niż trzeba. Wyświetlanie działa (stały kadr z `object-cover`); dokładne szerokości wymagałyby zapisania wymiarów.
- Limit 11 MB obejmuje wszystkie akcje panelu; akceptowalne, bo admin jest tylko w VPN.

## Rozważane alternatywy

- **Wolumen Dockera współdzielony przez web i admin:** najprostszy, ale użytkownik wybrał magazyn S3, który da się wymienić lub przenieść bez zmian w kodzie.
- **MinIO:** od października 2025 bez darmowych obrazów Dockera (tylko kod źródłowy), w 2026 repozytorium community zarchiwizowane, a poprawki bezpieczeństwa tylko w wersji płatnej.
- **RustFS:** najbliższy zamiennik MinIO, ale stabilny dopiero od września 2026. Do rozważenia, jeśli Garage przestanie wystarczać.
- **`next/image` z własnym `loader`:** funkcji nie da się przekazać z Server Component do komponentu klienckiego (`next/image`), więc trzeba by globalnego `loaderFile` albo klienckiego opakowania; `<img srcSet>` daje to samo bez tego.
- **Optymalizator `next/image` zamiast wariantów:** liczy rozmiary przy pierwszym żądaniu i trzyma je w cache aplikacji, a web potrzebowałby `sharp` i dostępu do oryginału. Warianty przy uploadzie liczą się raz i leżą obok oryginału.
- **Kolumna `imageKey` (migracja):** czystsza nazwa, ale wymaga migracji; użytkownik wybrał jeden adres w `imageUrl` z dopiskami rozdzielczości w nazwach plików.
- **Bezpośrednie adresy do Garage lub podpisane URL-e:** wystawiałyby S3 na zewnątrz i wymagały CORS; przy jednym użytkowniku w VPN proxy przez aplikację wystarcza.
