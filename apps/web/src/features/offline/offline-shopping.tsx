"use client";

import type { OfflineSnapshotDto, ShoppingListDto } from "@sano/core";
import { SHOPPING_LIST_MAX_SERVINGS } from "@sano/core/offline";
import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import { ItemCheckButton, ServingsFields } from "@/features/shopping-list/shopping-items";
import { ShoppingListView } from "@/features/shopping-list/shopping-list-view";
import { OFFLINE_HINT_ID } from "./offline-banner";

/**
 * Listy zakupów offline (własna i udostępnione) z migawki, w tym samym widoku co online. Odhaczenie
 * działa (kolejka zmian); porcje, dni, udostępnianie i nowa lista wymagają przeliczenia z planu
 * na serwerze (ADR 011, P5).
 */
export function OfflineShopping({
  snapshot,
  onChecked,
  busy,
}: {
  /** Migawka z nałożoną kolejką zmian. */
  snapshot: OfflineSnapshotDto;
  /** Odhaczenie albo odznaczenie: do kolejki zmian (ADR 011 P7). */
  onChecked: (listId: string, productId: string, checked: boolean) => void;
  /** Wysyłka kolejki w toku: odhaczanie czeka. */
  busy: boolean;
}) {
  const { own, shared } = snapshot.shopping;
  return (
    <>
      <NotebookHeader title="Zakupy" description={snapshot.days[0]?.profileName} />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-md flex-1 flex-col gap-10 px-4 py-6"
      >
        {own ? (
          <OfflineList list={own} onChecked={onChecked} busy={busy} />
        ) : (
          <section aria-labelledby="new-list" className="flex flex-col gap-4">
            <h2 id="new-list" className="text-lg font-bold">
              Nowa lista zakupów
            </h2>
            <p className="text-muted">Listę zakupów utworzysz po połączeniu.</p>
          </section>
        )}
        {shared.map((list) => (
          <OfflineList key={list.id} list={list} onChecked={onChecked} busy={busy} />
        ))}
      </main>
    </>
  );
}

function OfflineList({
  list,
  onChecked,
  busy,
}: {
  list: ShoppingListDto;
  onChecked: (listId: string, productId: string, checked: boolean) => void;
  busy: boolean;
}) {
  return (
    <ShoppingListView
      list={list}
      item={(item) => (
        <ItemCheckButton
          item={item}
          checked={item.checked}
          busy={busy}
          disabled={busy}
          onClick={() => onChecked(list.id, item.productId, !item.checked)}
        />
      )}
      recipe={(recipe) => (
        <div className="flex flex-col gap-1">
          <ServingsFields
            recipe={recipe}
            maxServings={SHOPPING_LIST_MAX_SERVINGS}
            disabled
            hintId={OFFLINE_HINT_ID}
          />
        </div>
      )}
      ownerTools={
        <p className="text-muted text-sm">
          Zmiana dni, udostępnianie, nowa lista i usunięcie listy są dostępne po połączeniu.
        </p>
      }
    />
  );
}
