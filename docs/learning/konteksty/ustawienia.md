# Ustawienia aplikacji

Kontekst `settings` w kodzie: `packages/domain/src/settings`, `packages/core/src/application/settings`. Tylko w adminie (moduł `settings` fasady admina, 2 operacje: `get`, `update`).

## Po co

Niektóre wartości zmienia admin, bez wdrożenia nowej wersji: dziś to dwa progi ostrzeżeń kcal. Ustawienia zmieniane przez admina trzymamy w bazie, a konfigurację środowiska w zmiennych środowiskowych (`CLAUDE.md`).

## Reguły

| Reguła                                                                                                                                                                                  | Dlaczego                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Dwa progi w procentach, liczby całkowite 0–100: ostrzeżenie kcal produktu (`productKcalTolerancePercent`, domyślnie 15%) i zamiennika (`substituteKcalTolerancePercent`, domyślnie 10%) | Admin może zaostrzyć albo poluzować kontrolę danych bez zmiany kodu       |
| Brak wiersza w bazie oznacza wartość domyślną z kodu (`DEFAULT_APP_SETTINGS`)                                                                                                           | Nowe ustawienie nie wymaga migracji danych                                |
| Próg tylko ostrzega, nigdy nie blokuje zapisu                                                                                                                                           | Ostrzeżenie łapie literówki, a nie zatrzymuje poprawnych danych z etykiet |

| Próg      | Gdzie działa                                             | Opis ostrzeżenia                                                                                    |
| --------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Produkt   | Formularz produktu (na żywo) i widok produktu do odczytu | [katalog: ostrzeżenie kcal produktu](katalog.md#ostrzeżenie-kcal-produktu-nie-blokuje-zapisu)       |
| Zamiennik | Formularz przepisu (na żywo, przy każdym zamienniku)     | [przepisy: ostrzeżenie kcal zamiennika](przepisy.md#ostrzeżenie-kcal-zamiennika-nie-blokuje-zapisu) |

## Przypadki użycia

### UC-A11. Ustawienia aplikacji

- Aktor: admin. Cel: zmienić progi ostrzeżeń kcal bez wdrożenia.
- Scenariusz: `/ustawienia` → `settings.get` (brak wiersza w bazie = wartość domyślna z `DEFAULT_APP_SETTINGS`) → zapis → `settings.update` (zod 0–100, liczba całkowita) → `AppSettings.with` → upsert kluczy w jednej transakcji.
- Błędy: „Próg: podaj wartość”, „Próg: podaj liczbę całkowitą”, „Próg: od 0 do 100%”.
- Wynik: „Zapisano ustawienia.”. Nowy próg działa przy następnym wczytaniu strony: w ostrzeżeniu produktu (na żywo w formularzu i w widoku do odczytu) oraz w podglądzie zamienników. Otwarty formularz zachowuje próg sprzed zmiany, bo dostał go od serwera przy renderze.
- Gdzie: `apps/admin/src/features/settings/*` → `packages/core/src/application/settings/settings-use-cases.ts` → `AppSettings` (`packages/domain/src/settings/app-settings.ts`) → `PrismaSettingsRepository`.

## Walidacje

| Obiekt / pole | Reguła           | Komunikat (przykład) | Typ     | Miejsce w kodzie                          |
| ------------- | ---------------- | -------------------- | ------- | ----------------------------------------- |
| Ustawienia    | całkowite 0–100% | „Próg: od 0 do 100%” | blokada | `settings-use-cases.ts`, `AppSettings.of` |

Próg z bazy, który mimo to jest niepoprawny (np. po ręcznym wpisie), wyłącza podgląd ostrzeżenia w formularzu zamiast rzucać błąd w trakcie renderu ([katalog, UC-A3](katalog.md#uc-a3-edycja-szkicu-produktu-i-kontrola-kcal)).

## Gdzie w kodzie

| Warstwa    | Pliki                                                                                                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ekran      | `apps/admin/src/app/ustawienia/page.tsx`, `apps/admin/src/features/settings/*` (podpowiedź progu z `formatKcalPerGram()`, [katalog](katalog.md#ostrzeżenie-kcal-produktu-nie-blokuje-zapisu)) |
| Use case'y | `packages/core/src/application/settings/settings-use-cases.ts` (moduł `settings-module.ts`)                                                                                                   |
| Domena     | `packages/domain/src/settings/app-settings.ts`                                                                                                                                                |
| Baza       | `AppSetting` (klucz–wartość), `PrismaSettingsRepository`                                                                                                                                      |

## Na rozmowie

- Ustawienia to tabela klucz–wartość z domyślnymi wartościami w kodzie: dodanie ustawienia nie wymaga migracji danych.
- Próg trafia do formularza z serwera jako prop, a podgląd liczy domena w przeglądarce. Dlatego otwarty formularz zachowuje stary próg do odświeżenia.
