import type { ProfileSummaryDto, ShoppingDaysChoiceDto, ShoppingListDto } from "@sano/core";
import { SHOPPING_LIST_MAX_SERVINGS } from "@sano/core/offline";
import { clearShoppingCheckedAction, deleteShoppingListAction } from "./actions";
import {
  DaysForm,
  ItemToggle,
  ListActionButton,
  ServingsControl,
  ShareForm,
} from "./shopping-forms";
import { Disclosure, ShoppingListView } from "./shopping-list-view";

/**
 * Lista zakupów online: wspólny `ShoppingListView` z formularzami Server Actions. Właściciel ma
 * też zmianę dni, udostępnianie, „Nowa lista” i usunięcie (osoba z udostępnieniem tylko odhacza
 * i zmienia porcje; reguły w domenie, tu tylko to, co pokazać).
 */
export function OnlineShoppingList({
  list,
  days,
  otherProfiles,
}: {
  list: ShoppingListDto;
  days: ShoppingDaysChoiceDto;
  otherProfiles: readonly ProfileSummaryDto[];
}) {
  return (
    <ShoppingListView
      list={list}
      item={(item) => <ItemToggle listId={list.id} item={item} />}
      recipe={(recipe) => (
        <ServingsControl
          listId={list.id}
          recipe={recipe}
          maxServings={SHOPPING_LIST_MAX_SERVINGS}
        />
      )}
      clearChecked={
        <ListActionButton action={clearShoppingCheckedAction} listId={list.id} variant="quiet">
          Wyczyść zaznaczenia
        </ListActionButton>
      }
      ownerTools={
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
      }
    />
  );
}
