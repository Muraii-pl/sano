# Otwarte pytania, rozbieżności i kierunki rozwoju

Co jest jeszcze nieustalone, gdzie dokumentacja i kod mogą się różnić i co planujemy dalej. Ustalone decyzje są w [decyzjach](decyzje.md).

## Rozbieżności między dokumentacją a kodem

Opis w `docs/learning/` zgadza się z kodem na dzień z [README](README.md). Znane rozbieżności między innymi dokumentami repo a kodem lub decyzjami:

- `docs/decisions/003-ui-theme.md` zapowiada linię marginesu (`MarginList`) „później dla pozycji posiłków”. Decyzja użytkownika z 2026-12-02 (`tasks/lessons.md`, sekcja UI) to cofnęła: margines tylko w krokach przepisu. ADR nie ma o tym adnotacji.

## Otwarte pytania

1. **Wersja w `pnpm dev`** zostaje stara po `release:version` do restartu serwera (opisane w `docs/conventions.md`). Czy to wystarcza, czy `next.config.ts` ma ją odświeżać? Nie ustalono.
2. **`release:status` jest tylko przypomnieniem** (nie widzi zmian tylko w `packages/*`). Czy dodać hook lub krok w `/review`, który to wymusza? ADR 006 tego nie zakłada.
3. **Czytniki ekranu:** listy wyboru (`Select`, `MultiSelect`, `Combobox`) sprawdzono tylko drzewem dostępności w Playwright, nie w NVDA ani VoiceOver.
4. **Kolejność miar produktu:** dziś alfabetyczna (`toProduct` sortuje po nazwie, [katalog](konteksty/katalog.md)). Czy po zapisie ma zostać kolejność wpisania przez admina? Wymagałoby to pola pozycji w `HouseholdMeasure`, czyli zmiany schematu.
5. **`Combobox` w `apps/web`** (np. wybór przepisu): wymaga sprawdzenia iOS: klawiatura ekranowa, `text-base`, cel dotyku szewronu (JSDoc w `combobox.tsx`). Do tego czasu w web tylko `Select`.
6. **Backup zdjęć:** zapowiedziany zrzut bazy nie obejmuje wolumenów Garage (`garage-meta`, `garage-data`). Kto i jak często je kopiuje? ADR 002 i ADR 008 wskazują potrzebę, ale nie ustalają sposobu.
7. **Przywrócenie zdjęcia po `pnpm db:seed`:** seed czyści bazę (adresy zdjęć znikają), ale nie magazyn, więc pliki zostają bez przepisu. Czy seed ma też czyścić magazyn, czy to wystarczy jako narzędzie developerskie? Nie ustalono.
8. **Rozmiar odpowiedzi ze zdjęciem w pamięci:** `S3RecipeImageReader.read` wczytuje cały plik (`transformToByteArray`), a Route Handler odsyła go jednym `Response`. Dla plików do ok. 300 KB (wersja 1600 px) to bez znaczenia, ale nie ma strumieniowania ani obsługi `ETag` / `304`. Czy to wystarczy przy jednym użytkowniku w VPN? Nie ustalono.
9. **Limit 11 MB dla wszystkich Server Actions admina** (`bodySizeLimit` w `apps/admin/next.config.ts`) dotyczy też akcji, które go nie potrzebują. Zaakceptowane w ADR 008 (admin tylko w VPN), ale nie ma osobnego endpointu na upload.
10. **Brak testów obróbki zdjęć:** `processRecipeImage` (limit pikseli, obrót EXIF, uszkodzony plik) i kolejność plik → baza → sprzątanie w `SetRecipeImage` sprawdzano ręcznie (skrypty w scratchpadzie, `tasks/todo.md`). Testy przyjdą razem z pierwszymi testami domeny po MVP.
11. **Wersja obrazu Garage jest przypięta** (`dxflrs/garage:v2.6.0`, `curlimages/curl:8.17.0` w `docker-compose.yml`). Nie ustalono, kto i jak często ją aktualizuje ani jak sprawdzić zgodność z formatem danych na wolumenie `garage-meta` przy aktualizacji.
12. **Ograniczenie dostępu do admina w Tailscale:** admin bez logowania jest pod `:8443` osiągalny z całego tailnetu, także z węzłów udostępnionych innym osobom (ADR 009). Repo nie mówi, czy reguły ACL są już ustawione. Do potwierdzenia przez autora.
13. **Strona „Brak połączenia” przy wyłączonym serwerze:** tekst mówi też o niedziałającym serwerze (ADR 009). Czy domownicy rozumieją, że to nie ich wina i że trzeba poprosić właściciela, nie ustalono.
14. **Server Actions bez sieci:** service worker obsługuje tylko nawigacje (GET). Zapis profilu albo stanu posiłku bez sieci kończy się błędem sieci formularza, nie stroną „Brak połączenia”, a kolejki zmian nie ma (`apps/web/public/sw.js`, filtr `request.method !== "GET"`). Czy komunikat w formularzu wystarczy do czasu trybu offline? Nie ustalono.
15. **Brak automatycznego testu service workera:** zachowanie (timeout 10 s, 502/503/504, precache fontów z CSS, aktualizacja cache) sprawdzono ręcznie (Playwright na `next start`, Docker, HTTPS, zatrzymany kontener, telefon), bez testów w repo (decyzja MVP). Zmiana wzorców `STATIC_ASSET` / `CSS_URL` w `sw.js` albo formatu wyjścia Next (nazwy plików w HTML `/offline`) może po cichu zepsuć precache; wykryje to dopiero instalacja SW (`cache.addAll` rzuci błąd).
16. **Ponowne pobranie strony offline po każdym buildzie:** `APP_BUILD_ID` zmienia adres SW także przy zmianie bez wpływu na `/offline` (kilkaset KB na telefon, ADR 009). Czy kiedyś porównywać skrót zawartości zamiast czasu builda? Nie ustalono.

## Kierunki rozwoju

Z `tasks/todo.md`, `tasks/ui-backlog.md` i dokumentów. Ocena wartości to propozycja.

| Kierunek                                                                                                    | Stan                                                                                                       | Wartość dla użytkownika                                                   |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Zdjęcia potraw: optymalizacja przechowywania, sprzątanie osieroconych plików, kopia zapasowa magazynu       | Zdjęcia działają (ADR 008); te trzy rzeczy to dług techniczny w `tasks/todo.md` i „do ustalenia” w ADR 002 | Pośrednia: mniej miejsca na dysku i pewność, że zdjęcia przetrwają awarię |
| Tryb offline: dziś instalowalne PWA (ikona, HTTPS w VPN) i strona „Brak połączenia”, bez danych w telefonie | PWA działa (ADR 009), sprawdzone na telefonie; zapis tygodnia w telefonie to osobne zadanie z własnym ADR  | Średnia za PWA (ikona, start bez paska); wysoka za tryb offline           |
| Tryb offline dla zapisanego tygodnia z synchronizacją                                                       | Zakres do ustalenia, potrzebny ADR                                                                         | Wysoka w kuchni i sklepie ze słabym zasięgiem                             |
| Lista zakupów z planu                                                                                       | Planowane, po MVP                                                                                          | Wysoka: zakupy na tydzień wprost z planu                                  |
| Masowa podmiana archiwalnego produktu w przepisach                                                          | Planowane                                                                                                  | Dla admina wysoka przy rosnącym katalogu                                  |
| Testy automatyczne domeny (Vitest)                                                                          | Planowane, po MVP                                                                                          | Pośrednia: mniej błędów w przeliczeniach                                  |
| Logowanie i konta                                                                                           | Bez terminu; osobna decyzja, profil może stać się kontem                                                   | Warunek udostępnienia poza dom                                            |
| Ulubione, notatka i ocena przepisu                                                                          | Planowane „później”, dane użytkownika na później                                                           | Średnia: personalizacja wyboru                                            |
| Usuwanie profilu razem z jego planami, z potwierdzeniem                                                     | Planowane, po MVP                                                                                          | Niska: porządek po domowniku, który przestał korzystać                    |
| Oznaczenie na liście przepisów z zamiennikiem odbiegającym kalorycznie                                      | Planowane, po MVP                                                                                          | Dla admina średnia: łatwiej znaleźć przepisy do poprawy                   |
| Unikalność nazwy profilu bez względu na wielkość liter w bazie                                              | Dług po review                                                                                             | Niska                                                                     |
| Strona `/komponenty` jako osobna aplikacja Storybook                                                        | Planowane (`tasks/ui-backlog.md`)                                                                          | Brak dla użytkownika, wygoda pracy nad UI                                 |
| Własny generator changelogu bez skrótu commita i z polskimi nagłówkami                                      | Odroczone, tylko jeśli zacznie przeszkadzać (ADR 006)                                                      | Niska: kosmetyka wpisów                                                   |
