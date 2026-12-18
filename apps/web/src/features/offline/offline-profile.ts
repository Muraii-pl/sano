/**
 * Profil, którego dane pokazuje widok offline (ADR 011). Ciasteczko profilu jest `httpOnly`, więc
 * strona offline go nie odczyta: id zapisuje odświeżacz migawki przy każdej stronie z profilem,
 * a usuwa strona bez profilu (wybór domownika po „Zmień profil”). Tylko w przeglądarce.
 */
const KEY = "sano-offline-profile";

export function offlineProfileId(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // pamięć niedostępna (np. tryb prywatny z blokadą)
  }
}

export function rememberOfflineProfile(profileId: string): void {
  try {
    localStorage.setItem(KEY, profileId);
  } catch {
    // bez zapisu widok offline pokaże „Brak połączenia”
  }
}

export function forgetOfflineProfile(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // jak wyżej
  }
}
