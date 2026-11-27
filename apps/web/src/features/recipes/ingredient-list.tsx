import type { AmountDto, RecipeIngredientDto } from "@sano/core";
import { formatIngredientAmount, formatKcal, formatMacro } from "@sano/core/format";

/**
 * Składniki przeliczone na wybraną liczbę porcji. Zamienniki tylko do podglądu,
 * w natywnym <details> (bez JS), przeliczone tą samą regułą co składnik.
 * Makro składnika zawsze na 100 g (nie zmienia się z porcjami), w stałych kolumnach,
 * żeby składniki dało się porównać wzrokiem w pionie.
 */
export function IngredientList({ ingredients }: { ingredients: RecipeIngredientDto[] }) {
  return (
    <div>
      <p className="text-muted mb-1 text-sm">Wartości odżywcze składników na 100 g.</p>
      <ul className="divide-line border-line divide-y border-y">
        {ingredients.map((line) => (
          <li key={line.ingredientId} className="py-3">
            <Amount amount={line} />
            {line.substitutes.length > 0 ? <Substitutes substitutes={line.substitutes} /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Amount({ amount }: { amount: AmountDto }) {
  const per100g = amount.nutritionPer100g;
  return (
    <>
      <p className="font-bold">{amount.productName}</p>
      <p>{formatIngredientAmount(amount.grams, amount.measure)}</p>
      <dl className="mt-2 grid grid-cols-4 gap-2 text-sm">
        <Per100g label="Kalorie" value={formatKcal(per100g.kcal)} />
        <Per100g label="Białko" value={formatMacro(per100g.protein)} />
        <Per100g label="Tłuszcze" value={formatMacro(per100g.fat)} />
        <Per100g label="Węglowodany" shortLabel="Węgle" value={formatMacro(per100g.carbs)} />
      </dl>
    </>
  );
}

function Per100g({
  label,
  shortLabel,
  value,
}: {
  label: string;
  shortLabel?: string;
  value: string;
}) {
  return (
    <div>
      <dt className="text-muted">
        {/* Wizualnie „na 100 g” stoi raz nad listą; czytnik słyszy je przy każdej wartości. */}
        <span aria-hidden="true">{shortLabel ?? label}</span>
        <span className="sr-only">{label} na 100 g</span>
      </dt>
      <dd className="text-graphite">{value}</dd>
    </div>
  );
}

function Substitutes({ substitutes }: { substitutes: AmountDto[] }) {
  return (
    <details className="group mt-1">
      <summary className="text-ink -mx-2 inline-flex min-h-11 list-none items-center gap-2 px-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="transition-transform group-open:rotate-90">
          ›
        </span>
        Zamienniki ({substitutes.length})
      </summary>
      <ul className="border-ink-soft ml-1 flex flex-col gap-3 border-l-2 pb-1 pl-4">
        {substitutes.map((substitute) => (
          <li key={substitute.productName}>
            <Amount amount={substitute} />
          </li>
        ))}
      </ul>
    </details>
  );
}
