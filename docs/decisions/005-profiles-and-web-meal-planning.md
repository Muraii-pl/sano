# 005. Profile bez logowania i planowanie posiłków w web

- Status: przyjęta
- Data: 2026-12-01

## Kontekst

Ekran startowy web to plan dnia „danego użytkownika”: posiłki z porą i grupą przepisów, z których wybiera się przepis, oraz dzienny cel kcal (decyzje z 2026-11-30). Dotąd model nie miał pojęcia użytkownika (`DayPlan` unikalny po dacie, jeden cel kcal), a fasada web z ADR 004 miała tylko odczyt opublikowanych przepisów. Aplikacja działa w VPN dla zaufanych domowników, bez logowania (ADR 002).

## Decyzja

1. **Profil zamiast konta.** Profil to osoba planująca posiłki: nazwa, dzienny cel kcal i szablon posiłków. Bez hasła i logowania. Profile zakłada i przełącza użytkownik w web (lista profili + „Nowy profil”); admin nimi nie zarządza.
2. **Wybrany profil w ciasteczku** (`httpOnly`, `SameSite=Lax`), nie w `localStorage`: strony renderuje serwer, więc musi znać profil już przy pierwszym żądaniu. Ciasteczko z nieistniejącym profilem = brak profilu (ekran wyboru, bez błędu).
3. **Szablon posiłków na profil:** posiłki w kolejności (1–8), każdy z nazwą, porą (przedział od–do, konkretna godzina albo „dowolna pora dnia”) i wymaganą grupą przepisów. Dzień powstaje z szablonu przy pierwszej zmianie w tym dniu (sam odczyt niczego nie zapisuje). Posiłki dnia mają kopię nazwy, pory i grupy, więc zmiana szablonu nie przepisuje zapisanych dni.
4. **Dzień nie jest w adresie.** ~~Plan to zawsze bieżący dzień profilu~~ → **zmiana 2026-12-02:** dzień wybiera użytkownik z paska tygodnia pon–nd albo kalendarza (dowolna data w technicznym zakresie 1900–2999). Wybór w ciasteczku obowiązuje tylko w dniu, w którym go dokonano, potem aplikacja wraca do „dziś” (na telefonie i w PWA ciasteczko sesyjne żyje tygodniami). „Dziś” liczone w strefie aplikacji (`Europe/Warsaw`), nie z zegara serwera.
5. **Web bez ogólnej listy przepisów.** Zakładki: Dzień, Profil. Grupy przepisów są dostępne tylko z wyboru przepisu dla posiłku. ~~Start od grupy posiłku~~ → **zmiana 2026-12-02:** tylko grupa posiłku, bez przełączania. Domena odrzuca przepis spoza grupy. Strona przepisu zostaje (link z posiłku).
6. **Fasada web dostaje zapis w swoich kontekstach** (zmiana zasady „web tylko odczyt” z ADR 004): planowanie dnia (wybór przepisu, stany posiłku; zmianę porcji usunięto 2026-12-02: posiłek to zawsze 1 porcja, porcje tylko na ekranie przepisu) i profile. Katalog, przepisy i ustawienia nadal tylko w fasadzie admina; granicę dalej pilnuje ESLint.

## Konsekwencje

- Każdy w VPN może przełączyć się na cudzy profil i zmienić jego plan. Akceptowalne dla domowników; logowanie (konta, hasła) to osobna decyzja później, a profil może wtedy stać się kontem.
- Plan wskazuje przepis, nie jego kopię: poprawka opublikowanego przepisu zmienia kcal w zapisanych dniach. Archiwalny przepis zostaje w zapisanym dniu (otwiera się pod adresem), ale nie ma go w wyborze.
- Grupa użyta w szablonie profilu blokuje jej usunięcie w adminie; w zapisanym dniu usunięcie grupy tylko ją odpina.
- Brak daty w adresie: nie da się podlinkować konkretnego dnia ani wrócić do niego przyciskiem „wstecz”. Świadomy wybór użytkownika (2026-12-01).
- Offline (zapisany tydzień w PWA) zbuduje się na tych samych use case'ach planowania (osobne zadanie).

## Rozważane alternatywy

- **Jeden wspólny plan bez profili** (stan modelu sprzed decyzji): odrzucone, bo domownicy jedzą różnie i mają różne cele kcal.
- **Logowanie już teraz:** odrzucone na MVP: dostęp i tak tylko przez VPN, a konta to hasła, sesje i reset hasła bez zysku dla domowników.
- **Profil w `localStorage`:** odrzucone, bo serwer nie widzi go przy renderze (pusty pierwszy ekran, potem doczytanie).
- **Data w adresie (`/dzien/2026-12-01`):** odrzucone przez użytkownika; stan dnia trzymamy poza routingiem.
- **Losowanie przepisów do nowego dnia** (jak w referencji): odrzucone przez użytkownika na rzecz pustych posiłków z „Wybierz przepis”.
