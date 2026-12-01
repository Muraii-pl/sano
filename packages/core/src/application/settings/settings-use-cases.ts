import type { SettingsRepository } from "@sano/domain";
import { z } from "zod";
import { numberError, parseDecimal } from "../form-input";
import type { AppSettingsDto } from "./dto";

/** Use case: ustawienia aplikacji (wartości domyślne dla brakujących). */
export class GetSettings {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(): Promise<AppSettingsDto> {
    return (await this.settings.get()).values();
  }
}

// Pusty tekst nie może po cichu stać się zerem (jak przy `z.coerce`).
function percent(example: string) {
  return z.preprocess(
    parseDecimal,
    z
      .number({ error: numberError("Próg", example) })
      .int("Próg: podaj liczbę całkowitą")
      .min(0, "Próg: od 0 do 100%")
      .max(100, "Próg: od 0 do 100%"),
  );
}

export const updateSettingsInput = z.object({
  productKcalTolerancePercent: percent("15"),
  substituteKcalTolerancePercent: percent("10"),
});
export type UpdateSettingsInput = z.input<typeof updateSettingsInput>;

/** Use case: zmiana ustawień. Reguły zakresu sprawdza też domena (`AppSettings.of`). */
export class UpdateSettings {
  constructor(private readonly settings: SettingsRepository) {}

  async execute(rawInput: UpdateSettingsInput): Promise<void> {
    const input = updateSettingsInput.parse(rawInput);
    const current = await this.settings.get();
    await this.settings.save(current.with(input));
  }
}
