import type { MealState, OfflineSnapshotDto } from "@sano/core";
import { formatDayShort } from "@sano/core/format";
import { OFFLINE_SCHEMA_VERSION, canMarkEatenOn } from "@sano/core/offline";
import { replaceChange } from "./store";

/**
 * Zmiany zrobione w widoku offline (ADR 011 P7): wpis bezwzględny (stan docelowy) do kolejki.
 * Stan „przed” (`from`) i wersja szablonu są zawsze z migawki, czyli z ostatniego stanu serwera,
 * więc kilka zmian tego samego posiłku daje jeden wpis z `from` sprzed pierwszej. Powrót do stanu
 * z migawki usuwa wpis: nie ma czego wysyłać.
 */

const STATE_LABEL: Record<MealState, string> = {
  EATEN: "zjedzony",
  SKIPPED: "pominięty",
  PLANNED: "cofnięcie do zaplanowanych",
};

export async function queueMealState(
  snapshot: OfflineSnapshotDto,
  date: string,
  position: number,
  state: MealState,
  today: string,
): Promise<void> {
  const day = snapshot.days.find((d) => d.date === date);
  const meal = day?.meals.find((m) => m.position === position);
  if (!day || !meal) return;
  // Reguła domeny także offline; serwer i tak sprawdzi ją przy zapisie swoim zegarem.
  if (state === "EATEN" && !canMarkEatenOn(date, today)) return;
  const key = `meal:${date}:${position}`;
  await replaceChange(
    snapshot.profileId,
    key,
    state === meal.state
      ? null
      : {
          id: newId(),
          kind: "mealState",
          date,
          position,
          state,
          from: meal.state,
          profileVersion: day.profileVersion,
          profileId: snapshot.profileId,
          key,
          label: `${meal.name} ${formatDayShort(date)} (${STATE_LABEL[state]})`,
          createdAt: new Date().toISOString(),
          schemaVersion: OFFLINE_SCHEMA_VERSION,
        },
  );
}

export async function queueShoppingCheck(
  snapshot: OfflineSnapshotDto,
  listId: string,
  productId: string,
  checked: boolean,
): Promise<void> {
  const list = [snapshot.shopping.own, ...snapshot.shopping.shared].find((l) => l?.id === listId);
  const item = list?.items.find((i) => i.productId === productId);
  if (!item) return;
  const key = `check:${listId}:${productId}`;
  await replaceChange(
    snapshot.profileId,
    key,
    checked === item.checked
      ? null
      : {
          id: newId(),
          kind: "shoppingCheck",
          listId,
          productId,
          checked,
          profileId: snapshot.profileId,
          key,
          label: `„${item.name}” na liście zakupów (${checked ? "odhaczony" : "odznaczony"})`,
          createdAt: new Date().toISOString(),
          schemaVersion: OFFLINE_SCHEMA_VERSION,
        },
  );
}

/** Id wpisu bez `crypto.randomUUID` (wymaga HTTPS, a aplikacja działa też po adresie IP w LAN). */
function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
