import {
  SHOPPING_LIST_MAX_SERVINGS,
  type ProfileSummaryDto,
  type ShoppingDaysChoiceDto,
  type ShoppingItemDto,
  type ShoppingListDto,
} from "@sano/core";
import { formatCount, formatGrams, formatShoppingDays } from "@sano/core/format";
import type { ReactNode } from "react";
import { clearShoppingCheckedAction, deleteShoppingListAction } from "./actions";
import {
  DaysForm,
  ItemToggle,
  ListActionButton,
  ServingsControl,
  ShareForm,
} from "./shopping-forms";

/**
 * Jedna lista zakupów: dni, przepisy z porcjami, produkty do odhaczenia. Właściciel ma też
 * zmianę dni, udostępnianie, „Nowa lista” i usunięcie (osoba z udostępnieniem tylko odhacza
 * i zmienia porcje; reguły w domenie, tu tylko to, co pokazać).
 */
export function ShoppingListView({
  list,
  days,
  otherProfiles,
}: {
  list: ShoppingListDto;
  days: ShoppingDaysChoiceDto;
  otherProfiles: readonly ProfileSummaryDto[];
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
                    <ItemToggle listId={list.id} item={item} />
                    <Sources item={item} />
                  </li>
                ))}
              </ul>
            )}
            {checked > 0 ? (
              <ListActionButton
                action={clearShoppingCheckedAction}
                listId={list.id}
                variant="quiet"
              >
                Wyczyść zaznaczenia
              </ListActionButton>
            ) : null}
          </section>

          <section aria-labelledby={`${headingId}-recipes`} className="flex flex-col gap-2">
            <h3 id={`${headingId}-recipes`} className="font-bold">
              Przepisy i porcje do kupienia
            </h3>
            <ul className="divide-line border-line divide-y border-y">
              {list.recipes.map((recipe) => (
                <li key={recipe.id} className="py-3">
                  <ServingsControl
                    listId={list.id}
                    recipe={recipe}
                    maxServings={SHOPPING_LIST_MAX_SERVINGS}
                  />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {owner ? (
        <div className="flex flex-col gap-3">
          <Disclosure summary="Zmień dni">
            {/* Klucz ze stanu z serwera: formularz z wartością początkową wraca do niej po zmianie
                listy (np. „Nowa lista”, zmiana przez drugą osobę), zamiast pokazywać stary wybór. */}
            <DaysForm
              key={`${list.id}:${list.dates.join()}`}
              mode="change"
              days={days}
              listId={list.id}
              currentDates={list.dates}
            />
          </Disclosure>
          <Disclosure summary="Udostępnij">
            <ShareForm
              key={`${list.id}:${list.sharedWith.map((p) => p.id).join()}`}
              listId={list.id}
              profiles={otherProfiles}
              sharedWith={list.sharedWith}
            />
          </Disclosure>
          <Disclosure summary="Nowa lista">
            <p className="text-sm">
              Nowa lista zastąpi tę: znikną odhaczenia, ręczne porcje i udostępnienie.
            </p>
            <DaysForm mode="replace" days={days} />
          </Disclosure>
          <Disclosure summary="Usuń listę">
            <ListActionButton action={deleteShoppingListAction} listId={list.id} variant="danger">
              Usuń listę zakupów
            </ListActionButton>
          </Disclosure>
        </div>
      ) : null}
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

function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="border-line rounded-control border">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-bold">
        {summary}
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </details>
  );
}
