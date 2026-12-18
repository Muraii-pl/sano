import type { ShoppingItemDto, ShoppingListDto, ShoppingRecipeDto } from "@sano/core";
import { formatCount, formatGrams, formatShoppingDays } from "@sano/core/format";
import type { ReactNode } from "react";

/**
 * Jedna lista zakupów: dni, przepisy z porcjami, produkty do odhaczenia. Widok wspólny dla online
 * i offline (ADR 011): przełączniki pozycji, porcje, „Wyczyść zaznaczenia” i narzędzia
 * właściciela (zmiana dni, udostępnianie, „Nowa lista”, usunięcie) podaje opakowanie.
 */
export function ShoppingListView({
  list,
  item: renderItem,
  recipe: renderRecipe,
  clearChecked,
  ownerTools,
}: {
  list: ShoppingListDto;
  /** Przełącznik pozycji (odhaczona / nie). */
  item: (item: ShoppingItemDto) => ReactNode;
  /** Przepis z porcjami do kupienia. */
  recipe: (recipe: ShoppingRecipeDto) => ReactNode;
  /** „Wyczyść zaznaczenia”, pokazane tylko przy odhaczonych pozycjach. */
  clearChecked?: ReactNode;
  /** Narzędzia właściciela pod listą (osoba z udostępnieniem ich nie widzi). */
  ownerTools?: ReactNode;
}) {
  const headingId = `list-${list.id}`;
  const owner = list.access === "OWNER";
  const checked = list.items.filter((i) => i.checked).length;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h2 id={headingId} className="text-lg font-bold">
          {owner ? "Twoja lista" : `Lista od: ${list.owner.name}`}
        </h2>
        <p className="text-graphite">{formatShoppingDays(list.dates)}</p>
        {owner && list.sharedWith.length > 0 ? (
          <p className="text-muted text-sm">
            Udostępniona: {list.sharedWith.map((p) => p.name).join(", ")}
          </p>
        ) : null}
        {list.mealsWithoutRecipe > 0 ? (
          <p className="text-muted text-sm">
            {formatCount(list.mealsWithoutRecipe, {
              one: "posiłek",
              few: "posiłki",
              many: "posiłków",
            })}{" "}
            bez przepisu w tych dniach: lista jest niepełna.
          </p>
        ) : null}
      </header>

      {list.recipes.length === 0 ? (
        <p>
          W tych dniach nie ma zaplanowanych posiłków z przepisem. Wybierz przepisy w planie dnia, a
          lista uzupełni się sama.
        </p>
      ) : (
        <>
          <section aria-labelledby={`${headingId}-items`} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <h3 id={`${headingId}-items`} className="font-bold">
                Produkty
              </h3>
              <p className="text-muted text-sm" aria-live="polite">
                Kupione {checked} z {list.items.length}
              </p>
            </div>
            {list.items.length === 0 ? (
              <p className="text-muted">Wszystkie przepisy mają 0 porcji: nic do kupienia.</p>
            ) : (
              <ul className="divide-line border-line divide-y border-y">
                {list.items.map((item) => (
                  <li key={item.productId} className="py-1">
                    {renderItem(item)}
                    <Sources item={item} />
                  </li>
                ))}
              </ul>
            )}
            {checked > 0 ? clearChecked : null}
          </section>

          <section aria-labelledby={`${headingId}-recipes`} className="flex flex-col gap-2">
            <h3 id={`${headingId}-recipes`} className="font-bold">
              Przepisy i porcje do kupienia
            </h3>
            <ul className="divide-line border-line divide-y border-y">
              {list.recipes.map((recipe) => (
                <li key={recipe.id} className="py-3">
                  {renderRecipe(recipe)}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {owner ? ownerTools : null}
    </section>
  );
}

/** Z których przepisów pochodzi pozycja (tylko gdy z więcej niż jednego), bez JS. */
function Sources({ item }: { item: ShoppingItemDto }) {
  if (item.sources.length < 2) {
    return <p className="text-muted pb-1 pl-10 text-sm">{item.sources[0]?.recipeName}</p>;
  }
  return (
    <details className="pb-1 pl-10 text-sm">
      <summary className="text-muted cursor-pointer">
        {formatCount(item.sources.length, { one: "przepis", few: "przepisy", many: "przepisów" })}
      </summary>
      <ul className="text-graphite mt-1">
        {item.sources.map((source) => (
          <li key={source.recipeId}>
            {source.recipeName}: {formatGrams(source.grams)}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Rozwijana sekcja narzędzi listy (natywne `<details>`, bez JS). */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="border-line rounded-control border">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-bold">
        {summary}
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </details>
  );
}
