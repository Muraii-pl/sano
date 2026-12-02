/** Port: „dziś” jako dzień kalendarzowy RRRR-MM-DD w strefie aplikacji (nie z zegara serwera). */
export interface Clock {
  today(): string;
}

/**
 * Zegar w podanej strefie (np. `Europe/Warsaw`). Serwer w Dockerze ma zwykle UTC, więc po północy
 * czasu polskiego „dziś” z zegara serwera byłoby jeszcze wczoraj. Zła nazwa strefy: błąd od razu.
 */
export function zonedClock(timeZone: string): Clock {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // Z części daty, nie z kształtu sformatowanego tekstu (zależy od lokalizacji i wersji ICU).
  return {
    today: () => {
      const parts = Object.fromEntries(
        format.formatToParts(new Date()).map((part) => [part.type, part.value]),
      );
      return `${parts.year}-${parts.month}-${parts.day}`;
    },
  };
}
