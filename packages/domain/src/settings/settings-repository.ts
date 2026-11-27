import type { AppSettings } from "./app-settings";

/** Port: ustawienia aplikacji. Brakująca lub nieczytelna wartość w bazie → wartość domyślna. */
export interface SettingsRepository {
  get(): Promise<AppSettings>;
  save(settings: AppSettings): Promise<void>;
}
