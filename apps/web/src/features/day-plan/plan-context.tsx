import type { DayPlanDto } from "@sano/core";

/**
 * Co było na ekranie, kiedy użytkownik kliknął: profil, dzień i wersja szablonu. Formularze planu
 * odsyłają to w ukrytych polach: zmiana trafia w dzień z ekranu (nie w „dziś” z zegara serwera),
 * akcja odrzuca ją przy innym profilu w ciasteczku (druga karta), a use case przy niezapisanym dniu,
 * jeśli szablon zmienił się od wyświetlenia. Data nie trafia do adresu (ADR 005).
 */
export interface PlanContext {
  profileId: string;
  date: string;
  profileVersion: string;
}

export function planContextOf(profileId: string, day: DayPlanDto): PlanContext {
  return { profileId, date: day.date, profileVersion: day.profileVersion };
}

export function PlanContextFields({ plan }: { plan: PlanContext }) {
  return (
    <>
      <input type="hidden" name="profileId" value={plan.profileId} />
      <input type="hidden" name="date" value={plan.date} />
      <input type="hidden" name="profileVersion" value={plan.profileVersion} />
    </>
  );
}
