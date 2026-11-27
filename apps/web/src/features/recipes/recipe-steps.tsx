import { MarginList } from "@sano/ui";

/**
 * Kroki przygotowania (prawdziwa sekwencja: numeracja na marginesie) i wskazówki (bez numerów).
 * Domena dopuszcza przepis bez kroków i bez wskazówek: wtedy sekcji nie pokazujemy.
 */
export function RecipeSteps({ steps, tips }: { steps: string[]; tips: string[] }) {
  return (
    <>
      {steps.length > 0 ? (
        <section aria-labelledby="recipe-steps">
          <h2 id="recipe-steps" className="mb-1 text-xl font-bold">
            Jak to zrobić?
          </h2>
          <MarginList items={steps} className="-ml-2" />
        </section>
      ) : null}
      {tips.length > 0 ? (
        <section aria-labelledby="recipe-tips">
          <h2 id="recipe-tips" className="mb-1 text-xl font-bold">
            Wskazówki
          </h2>
          <ul className="divide-line border-line divide-y border-y">
            {tips.map((tip, index) => (
              // Indeks jako klucz: lista statyczna, a dwie wskazówki mogą mieć ten sam tekst.
              <li key={index} className="py-3">
                {tip}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
