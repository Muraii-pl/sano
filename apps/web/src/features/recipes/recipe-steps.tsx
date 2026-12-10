import type { RecipeSectionDto, StepDto } from "@sano/core";
import { formatStepReference } from "@sano/core/format";
import { MarginList } from "@sano/ui";

/**
 * Kroki przygotowania (prawdziwa sekwencja: numeracja na marginesie) i wskazówki (bez numerów).
 * Najpierw kroki części głównej, potem sekcji z krokami (podtytuł, numeracja od 1 w każdej).
 * Domena dopuszcza przepis bez kroków i bez wskazówek: wtedy sekcji nie pokazujemy.
 * Odwołania do składników w krokach są pogrubione, z ilością przeliczoną na wybrane porcje.
 */
export function RecipeSteps({
  steps,
  sections,
  tips,
}: {
  steps: StepDto[];
  sections: Pick<RecipeSectionDto, "sectionId" | "name" | "steps">[];
  tips: string[];
}) {
  const sectionsWithSteps = sections.filter((section) => section.steps.length > 0);
  return (
    <>
      {steps.length > 0 || sectionsWithSteps.length > 0 ? (
        <section aria-labelledby="recipe-steps" className="flex flex-col gap-4">
          <h2 id="recipe-steps" className="-mb-3 text-xl font-bold">
            Jak to zrobić?
          </h2>
          {steps.length > 0 ? <MarginList items={steps.map(renderStep)} className="-ml-2" /> : null}
          {sectionsWithSteps.map((section) => (
            <section key={section.sectionId} aria-labelledby={`steps-${section.sectionId}`}>
              <h3 id={`steps-${section.sectionId}`} className="text-lg font-bold">
                {section.name}
              </h3>
              <MarginList items={section.steps.map(renderStep)} className="-ml-2" />
            </section>
          ))}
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

/** Krok jako tekst z pogrubionymi odwołaniami, np. „Rozgrzej **oliwa z oliwek (1 x łyżeczka, 5 g)**”. */
function renderStep(step: StepDto) {
  return (
    <>
      {step.map((segment, index) =>
        segment.kind === "text" ? (
          // Indeks jako klucz: segmenty kroku to statyczna lista.
          <span key={index}>{segment.text}</span>
        ) : (
          <strong key={index}>
            {formatStepReference(
              segment.amount.productName,
              segment.amount.grams,
              segment.amount.measure,
            )}
          </strong>
        ),
      )}
    </>
  );
}
