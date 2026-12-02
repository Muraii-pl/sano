import "server-only";
import { getWebCore } from "@sano/core/web";
import { cookies } from "next/headers";

/**
 * Wybrany dzień planu (ADR 005: dzień nie jest w adresie). Ciasteczko `data@dzieńWyboru`:
 * wybór obowiązuje tylko w dniu, w którym go dokonano (reguła w core, `day.resolve`), bo na
 * telefonie i w PWA ciasteczko sesyjne żyje tygodniami. Zapis w `selectDayAction`.
 */
export const DAY_COOKIE = "sano-day";

/** Wybrany dzień (zła, nieaktualna albo brak wartości = dziś) i dzisiejsza data. */
export async function resolveSelectedDay(): Promise<{ date: string; today: string }> {
  const [date, chosenOn] = ((await cookies()).get(DAY_COOKIE)?.value ?? "").split("@");
  return getWebCore().day.resolve.execute({ date, chosenOn });
}
