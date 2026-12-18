import { formatServings } from "@sano/core/format";
import { MAX_SERVINGS } from "@sano/core/offline";
import { buttonStyles } from "@sano/ui";
import { AppLink } from "@/features/navigation/app-link";

interface ServingsStepperProps {
  recipeId: string;
  servings: number;
  baseServings: number;
}

/**
 * Licznik porcji „− N +” z zalecaną liczbą porcji (bazową z przepisu), gdy jest
 * większa niż 1. Zwykłe linki do `?porcje=N`: online przeliczenie robi serwer (domena),
 * działa bez JS; offline ta sama domena w przeglądarce (ADR 011). `replace` nie zaśmieca
 * historii, `scroll={false}` nie przewija na górę.
 */
export function ServingsStepper({ recipeId, servings, baseServings }: ServingsStepperProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-bold">Ile porcji chcesz zrobić?</p>
        {/* Przepis rozpisany na kilka porcji (np. danie, którego nie robi się na jedną osobę):
            stała informacja, także po −/+, żeby było wiadomo, do czego wrócić. */}
        {baseServings > 1 ? (
          <p className="text-muted text-sm">Zalecana liczba porcji: {baseServings}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <StepLink recipeId={recipeId} target={servings - 1} label="Mniej porcji" sign="−" />
        {/* <output> ma niejawną rolę `status`: czytnik ogłasza zmianę po −/+ (nawigacja kliencka
            zachowuje ten element w DOM). Czytnik słyszy „3 porcje”, a nie „3 (3 porcje)”. */}
        <output className="font-display min-w-8 text-center text-xl font-bold">
          <span aria-hidden="true">{servings}</span>
          <span className="sr-only">{formatServings(servings)}</span>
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
  const className = buttonStyles({ variant: "secondary", size: "icon" });
  const sigil = <span aria-hidden="true">{sign}</span>;

  // Na granicy span, nie wyłączony <Link>: klawiatura nadal aktywowałaby link (packages/ui).
  // `role="link"`: bez roli czytnik ignoruje aria-label i aria-disabled na spanie.
  if (target < 1 || target > MAX_SERVINGS) {
    return (
      <span role="link" aria-disabled="true" aria-label={label} className={className}>
        {sigil}
      </span>
    );
  }
  return (
    <AppLink
      href={`/przepisy/${recipeId}?porcje=${target}`}
      replace
      scroll={false}
      aria-label={`${label}: ${formatServings(target)}`}
      className={className}
    >
      {sigil}
    </AppLink>
  );
}
