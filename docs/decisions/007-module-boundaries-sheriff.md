# 007. Granice modułów wewnątrz pakietów: Sheriff

- Status: przyjęta
- Data: 2026-12-04

## Kontekst

ADR 004 podzielił core na warstwy (`application`, `infrastructure`, `composition`, `presentation`) i konteksty (`catalog`, `recipes`, `meal-planning`, `settings`), a domena ma te same konteksty plus `shared`. Granicę między aplikacjami a fasadami pilnował ESLint (`no-restricted-imports` w `apps/*`), ale `packages/core` i `packages/domain` nie miały lintu wcale. Warstwy, kierunek zależności kontekstów i zasada „use case bierze z presentation tylko formatery do komunikatów” były tylko opisem w CLAUDE.md. Łatwo je złamać jednym importem względnym, np. przy pracy nad zdjęciami potrawy, gdzie use case potrzebował nazw plików z `presentation/`.

## Decyzja

1. **Sheriff (`@sheriff-arch/sheriff-core` + `@sheriff-arch/eslint-plugin-sheriff`, wersja przypięta) pilnuje granic wewnątrz pakietów.** Moduł to katalog (`enableBarrelLess: true`, bez plików `index.ts`). Tagi i reguły (`depRules`) są w `sheriff.config.ts`:
   - domena: `domain:<context>`, porządek shared ← catalog ← recipes ← meal-planning, settings tylko shared;
   - core: `core-app:<context>` w tym samym porządku (jedna funkcja `contextRules` dla obu pakietów), `core-app:shared` dla plików wprost w `application/`, `core:infrastructure` (tylko `core-app:shared`), `core:composition` (wszystko), `core:presentation` (nic z core), wejścia pakietu bez dostępu do `infrastructure`.
2. **Jeden `sheriff.config.ts` w korzeniu repo.** Sheriff szuka configu w katalogu ostatniego `tsconfig` w łańcuchu `extends`, a `packages/core` i `packages/domain` dziedziczą po `tsconfig.base.json`. Config w pakiecie jest po cichu ignorowany (domyślne ustawienia, brak reguł). Wejścia pakietów to `entryPoints`; CLI: `pnpm exec sheriff verify <wejście>` i `sheriff list <wejście>`.
3. **Granice między pakietami zostają przy `no-restricted-imports`.** Sheriff nie rozwiązuje importów pakietów workspace (`@sano/domain`, `@sano/core/web` trafiają do `unresolvedImports`), co sprawdziła próba przed wdrożeniem. Dlatego:
   - aplikacje: bez zmian (ADR 004, pkt 6);
   - domena: zakaz `@sano/*`, `@prisma/*`, `next`, `react`;
   - core: zakaz `@sano/core*` wewnątrz core, `next`, `react`; `@sano/db` tylko w `infrastructure/` i `composition/`; w `application/` z presentation tylko `presentation/format`; w `presentation/`, `format.ts` i `preview.ts` zakaz `server-only` i `node:*` (wejścia dla komponentów klienckich);
   - wszędzie zakaz dynamicznego `import()`, który omija oba narzędzia.
4. **Nowa zależność między modułami to zmiana w `sheriff.config.ts` z komentarzem**, nie wyłączenie reguły w kodzie.

## Konsekwencje

- `pnpm lint` obejmuje `packages/domain` i `packages/core` (typescript-eslint `recommended` + Sheriff + reguły importów). Naruszenie granicy to błąd lintu, a krok nie jest skończony bez czystego lintu.
- Kierunek apps → core → domain pilnuje dodatkowo pnpm: pakiet nie zaimportuje zależności, której nie ma w swoim `package.json`.
- Wyjątek (2026-12-15): `@sano/db` ma `@sano/domain` jako devDependency, używaną tylko w seedzie (`prisma/seed.ts`) do sprawdzenia odwołań w krokach tymi samymi regułami co admin (`checkStepReferences`). Kod pakietu (`src/`) domeny nie importuje (pilnuje `no-restricted-imports` w `packages/db/eslint.config.mjs`, `pnpm lint` obejmuje teraz `packages/db`), a domena od niczego nie zależy, więc cyklu nie ma. Seed nie może użyć core, bo core zależy od db.
- Sheriff to projekt 0.x (w 0.21 zmienił nazwę pakietów z `@softarc/*` na `@sheriff-arch/*`); aktualizacje mogą wymagać zmian w configu.
- Moduły wewnątrz aplikacji (`features/*` w web i admin) nie są objęte. Można je dodać później tym samym configiem, jeśli aplikacje urosną.

## Rozważane alternatywy

- **Tylko `no-restricted-imports` z wzorcami ścieżek:** bez nowej zależności, ale reguły per katalog i per kierunek robią się długie i łatwo w nich o lukę (każda para warstw osobno). Zostawione tam, gdzie Sheriff nie sięga.
- **`eslint-plugin-boundaries`:** podobne możliwości, ale konfiguracja elementów przez wzorce plików jest bardziej rozbudowana, a użytkownik wskazał Sheriff.
- **`paths` w tsconfig, żeby Sheriff widział `@sano/*`:** zmienia rozwiązywanie importów w Next i tsc tylko na potrzeby narzędzia. Odrzucone.
- **Config Sheriffa w każdym pakiecie:** nie działa (patrz pkt 2 decyzji).
