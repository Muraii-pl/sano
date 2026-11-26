# packages/domain (logika domenowa)

Zasady ogólne: ../../CLAUDE.md. Tu tylko to, co dotyczy logiki domenowej.

- Czysty TypeScript: bez Reacta, Next.js i dostępu do bazy. Same funkcje i typy.
- Zawiera przeliczanie porcji, sumowanie makro, przeliczanie zamienników (tylko podgląd, bez wpływu na makro) i formatowanie miar domowych (docs/architecture.md#przeliczanie-porcji).
- Każda funkcja ma testy jednostkowe z konkretnymi przykładami liczbowymi.
- Zaokrąglaj tylko w funkcjach formatujących do wyświetlania, nigdy w obliczeniach.
