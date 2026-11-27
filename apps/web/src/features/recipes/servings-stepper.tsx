import { MAX_SERVINGS } from "@sano/core";
import { formatServings } from "@sano/core/format";
import { buttonStyles } from "@sano/ui";
import Link from "next/link";

interface ServingsStepperProps {
  recipeId: string;
  servings: number;
  baseServings: number;
}

/**
 * Licznik porcji „− N +”. Zwykłe linki do `?porcje=N`: przeliczenie robi serwer (domena),
 * działa bez JS. `replace` nie zaśmieca historii, `scroll={false}` nie przewija na górę.
 */
export function ServingsStepper({ recipeId, servings, baseServings }: ServingsStepperProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-bold">Ile porcji chcesz zrobić?</p>
        {servings !== baseServings ? (
          <p className="text-muted text-sm">Przepis bazowo: {formatServings(baseServings)}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <StepLink recipeId={recipeId} target={servings - 1} label="Mniej porcji" sign="−" />
        {/* aria-live: czytnik ogłasza nową liczbę po kliknięciu −/+. */}
        <output aria-live="polite" className="font-display min-w-8 text-center text-xl font-bold">
          {servings}
          <span className="sr-only"> ({formatServings(servings)})</span>
        </output>
        <StepLink recipeId={recipeId} target={servings + 1} label="Więcej porcji" sign="+" />
      </div>
    </div>
  );
}

function StepLink({
  recipeId,
  target,
  label,
  sign,
}: {
  recipeId: string;
  target: number;
  label: string;
  sign: string;
}) {
  const className = buttonStyles({ variant: "secondary", className: "w-11 px-0 text-xl" });
  const sigil = <span aria-hidden="true">{sign}</span>;

  // Na granicy span, nie wyłączony <Link>: klawiatura nadal aktywowałaby link (packages/ui).
  if (target < 1 || target > MAX_SERVINGS) {
    return (
      <span aria-disabled="true" aria-label={label} className={className}>
        {sigil}
      </span>
    );
  }
  return (
    <Link
      href={`/przepisy/${recipeId}?porcje=${target}`}
      replace
      scroll={false}
      aria-label={`${label}: ${formatServings(target)}`}
      className={className}
    >
      {sigil}
    </Link>
  );
}
