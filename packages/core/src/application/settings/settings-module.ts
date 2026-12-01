import type { Repositories } from "../repositories";
import { GetSettings, UpdateSettings } from "./settings-use-cases";

/** Kontekst ustawień aplikacji (progi ostrzeżeń). Tylko panel admina. */
export function createSettingsModule({ settings }: Pick<Repositories, "settings">) {
  return {
    get: new GetSettings(settings),
    update: new UpdateSettings(settings),
  };
}
