import { getPrisma } from "@sano/db";
import type { ShoppingListEvents } from "../application/shopping-list-events";
import { PostgresShoppingListEvents } from "../infrastructure/postgres-shopping-list-events";

let events: ShoppingListEvents | undefined;

/**
 * Powiadomienia o zmianach list zakupów (Postgres `LISTEN/NOTIFY`), jedne na proces. Leniwie:
 * połączenie słuchacza powstaje dopiero przy pierwszej subskrypcji (strona z listą otwarta).
 */
export function sharedShoppingListEvents(): ShoppingListEvents {
  events ??= lazyEvents();
  return events;
}

function lazyEvents(): ShoppingListEvents {
  let real: PostgresShoppingListEvents | undefined;
  const get = () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("Brak zmiennej środowiskowej DATABASE_URL");
    real ??= new PostgresShoppingListEvents(getPrisma(), connectionString);
    return real;
  };
  return {
    publish: (profileId, origin) => get().publish(profileId, origin),
    subscribe: (profileIds, onChange) => get().subscribe(profileIds, onChange),
  };
}
