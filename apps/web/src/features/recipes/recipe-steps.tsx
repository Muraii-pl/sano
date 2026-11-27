import { MarginList } from "@sano/ui";

/** Kroki przygotowania (prawdziwa sekwencja: numeracja na marginesie) i wskazówki (bez numerów). */
export function RecipeSteps({ steps, tips }: { steps: string[]; tips: string[] }) {
  return (
    <>
      <section aria-labelledby="recipe-steps">
        <h2 id="recipe-steps" className="mb-1 text-xl font-bold">
          Jak to zrobić?
        </h2>
        <MarginList items={steps} className="-ml-2" />
      </section>
      {tips.length > 0 ? (
        <section aria-labelledby="recipe-tips">
          <h2 id="recipe-tips" className="mb-1 text-xl font-bold">
            Wskazówki
          </h2>
          <ul className="divide-line border-line divide-y border-y">
            {tips.map((tip) => (
              <li key={tip} className="py-3">
                {tip}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
