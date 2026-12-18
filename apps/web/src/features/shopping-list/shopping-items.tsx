import type { ShoppingItemDto, ShoppingRecipeDto } from "@sano/core";
import { formatCount, formatIngredientAmount, formatServings } from "@sano/core/format";
import { CheckIcon, buttonStyles } from "@sano/ui";
import type { MouseEventHandler } from "react";

/**
 * Wygląd pozycji i porcji listy zakupów bez zapisu, wspólny dla online i offline (ADR 011).
 * Zapis robi to, co je otacza: online formularze z Server Actions (`shopping-forms.tsx`),
 * offline kolejka zmian.
 */

/**
 * Pozycja listy jako przełącznik (`aria-pressed`). Bez `onClick` to przycisk `submit` formularza
 * wokół (online), z `onClick` zwykły przycisk (offline).
 */
export function ItemCheckButton({
  item,
  checked,
  busy = false,
  disabled = false,
  onClick,
}: {
  item: ShoppingItemDto;
  /** Stan na ekranie (online optymistyczny, offline z kolejki), nie zawsze `item.checked`. */
  checked: boolean;
  busy?: boolean;
  /** Bez możliwości zmiany (np. offline w trakcie wysyłania kolejki). */
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) {
  const amount = formatIngredientAmount(item.grams, item.measure);
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      aria-pressed={checked}
      aria-busy={busy || undefined}
      disabled={disabled}
      className="hover:bg-ink-soft rounded-control flex min-h-11 w-full items-start gap-3 px-1 py-2 text-left"
    >
      <span
        aria-hidden="true"
        className={`rounded-check mt-0.5 flex size-6 shrink-0 items-center justify-center border-2 ${
          checked ? "border-ink bg-ink text-paper" : "border-ink bg-sheet"
        }`}
      >
        {checked ? <CheckIcon /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
        <span className={`font-bold ${checked ? "text-muted line-through" : ""}`}>{item.name}</span>
        <span className={checked ? "text-muted line-through" : "text-graphite"}>{amount}</span>
      </span>
    </button>
  );
}

/**
 * Przepis z porcjami na liście: −/+ to przyciski `submit` z porcjami docelowymi (pole `servings`),
 * „Przywróć” wysyła `reset`. Formularz wokół zapisuje (online); `disabled` wyłącza wszystkie
 * (w trakcie zapisu, offline).
 */
export function ServingsFields({
  recipe,
  maxServings,
  disabled,
  hintId,
}: {
  recipe: ShoppingRecipeDto;
  /** `SHOPPING_LIST_MAX_SERVINGS` z `@sano/core/offline`. */
  maxServings: number;
  disabled: boolean;
  /** Id podpowiedzi, dlaczego przyciski są nieaktywne (offline: „po połączeniu”). */
  hintId?: string;
}) {
  const step = (target: number, label: string, sign: string) => (
    <button
      type="submit"
      name="servings"
      value={target}
      disabled={disabled || target < 0 || target > maxServings}
      aria-label={`${recipe.name}: ${label} (${formatServings(target)})`}
      aria-describedby={hintId}
      className={buttonStyles({ variant: "secondary", size: "icon" })}
    >
      <span aria-hidden="true">{sign}</span>
    </button>
  );
  const meals = formatCount(recipe.plannedMeals, {
    one: "posiłek",
    few: "posiłki",
    many: "posiłków",
  });
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">{recipe.name}</p>
          <p className="text-muted text-sm">
            {recipe.overridden ? `Z planu: ${meals}` : `${meals} w planie`}
            {recipe.servings === 0 ? ". Nie kupuję" : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {step(recipe.servings - 1, "mniej porcji", "−")}
          <output className="font-display min-w-8 text-center text-xl font-bold">
            <span aria-hidden="true">{recipe.servings}</span>
            <span className="sr-only">{formatServings(recipe.servings)}</span>
          </output>
          {step(recipe.servings + 1, "więcej porcji", "+")}
        </div>
      </div>
      {recipe.overridden ? (
        <button
          type="submit"
          name="reset"
          value="true"
          disabled={disabled}
          aria-describedby={hintId}
          className={buttonStyles({ variant: "quiet", className: "self-start" })}
        >
          Przywróć porcje z planu ({recipe.plannedMeals})
        </button>
      ) : null}
    </>
  );
}
