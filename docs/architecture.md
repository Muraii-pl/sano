# Architektura

## Przegląd
Monorepo z dwiema aplikacjami. `apps/api` (NestJS) udostępnia REST API nad bazą PostgreSQL: przepisy, składniki, zamienniki, grupy przepisów i plany dnia użytkownika. `apps/web` (React, PWA) to aplikacja mobilna w przeglądarce, która ma działać także offline dla już pobranego planu dnia i przepisów. Przeliczanie porcji i makroskładników to czysta logika domenowa, współdzielona przez oba projekty.

## Moduły
| Katalog | Odpowiedzialność |
|---|---|
| `apps/api` | NestJS: REST API, walidacja, dostęp do bazy, migracje |
| `apps/web` | React PWA: UI planu dnia, szczegóły przepisu, wybór przepisu i zamienników |
| `packages/domain` (TODO, do decyzji) | Współdzielone typy i logika przeliczeń (porcje, makro) |

## Model domeny (wstępny)
Wyprowadzony z wymagań i zrzutów w `docs/reference/screens/`. Nazwy encji mogą się zmienić. Zmiany zapisujemy tutaj.

- **Product (składnik bazowy)**: nazwa, wartości odżywcze na 100 g (kcal, białko, tłuszcze, węglowodany), opcjonalne miary domowe z wagą (np. `sztuka = 160 g`, `łyżeczka = 5 g`, `szklanka = 250 g`).
- **Recipe (przepis)**: nazwa, zdjęcie, czas przygotowania, czas łączny, **bazowa liczba porcji**, kroki (lista, z prostym formatowaniem), wskazówki, grupa, ocena.
- **RecipeGroup (grupa przepisów)**: np. „Desery i przekąski”. Lista grup jest jeszcze do zdefiniowania. Przepis należy do jednej grupy (TODO: czy może do kilku?).
- **RecipeIngredient**: przepis × produkt, ilość w gramach dla bazowej liczby porcji i opcjonalnie miara domowa do wyświetlania (np. `2 x sztuka (320 g)`).
- **IngredientSubstitute (zamiennik)**: dla danego RecipeIngredient lista alternatywnych produktów z własną gramaturą (np. oliwa 10 g → olej rzepakowy 10 g; chleb żytni 60 g → chleb bezglutenowy 50 g). Zamiennik może mieć inną wagę niż oryginał.
- **DayPlan (plan dnia)**: użytkownik × data, liczba posiłków w dniu.
- **MealSlot (posiłek)**: pozycja w dniu (Posiłek 1..N), wybrany przepis, **liczba porcji**, wybrane zamienniki składników.
- Dane użytkownika (później): ulubione przepisy, prywatna notatka do przepisu, ocena przepisu.

## Przeliczanie porcji
- Źródłem prawdy są gramy dla bazowej liczby porcji przepisu.
- Gramy po przeliczeniu: `gramy_bazowe × porcje / porcje_bazowe`.
- Miara domowa: `gramy / waga_miary`, zaokrąglona do czytelnej wartości (np. 0,5; 1; 1,5). Gramy w nawiasie pokazujemy zawsze.
- Makro posiłku liczymy z gramów każdego składnika (z uwzględnieniem wybranego zamiennika): `wartość_na_100g × gramy / 100`, a potem sumujemy.
- Na ekranie przepisu pokazujemy makro **na jedną porcję**.
- Zaokrąglamy dopiero przy wyświetlaniu, nigdy w trakcie obliczeń.

## Przepływ danych
web → REST (`apps/api`) → serwis domenowy → PostgreSQL. TODO: autoryzacja użytkowników, strategia cache/offline w PWA.

## Integracje zewnętrzne
Brak (na razie). TODO: przechowywanie zdjęć przepisów.

## Miejsca wrażliwe
- Logika przeliczeń porcji i makro: każda zmiana wymaga testów.
- Migracje bazy.
