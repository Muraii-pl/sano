import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  type AppSettingsValues,
  type SettingsRepository,
} from "@sano/domain";
import type { PrismaClient } from "@sano/db";

type SettingKey = keyof AppSettingsValues;
const KEYS = Object.keys(DEFAULT_APP_SETTINGS) as SettingKey[];

/**
 * Ustawienia jako wiersze klucz–wartość (`AppSetting`). Brak wiersza → wartość domyślna z domeny.
 * Wartość nieczytelna albo łamiąca regułę domeny też daje domyślną (z ostrzeżeniem w logu),
 * żeby zły wpis w bazie nie wyłączył panelu.
 */
export class PrismaSettingsRepository implements SettingsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async get(): Promise<AppSettings> {
    const rows = await this.prisma.appSetting.findMany({ where: { key: { in: KEYS } } });
    let settings = AppSettings.defaults();
    for (const row of rows) {
      // Pusty tekst to nie 0: `Number("")` dałoby poprawny próg 0% zamiast wartości domyślnej.
      const value = row.value.trim() === "" ? Number.NaN : Number(row.value);
      try {
        settings = settings.with({ [row.key]: value });
      } catch {
        console.warn(`Ustawienie ${row.key}="${row.value}" jest niepoprawne, używam domyślnego`);
      }
    }
    return settings;
  }

  async save(settings: AppSettings): Promise<void> {
    const values = settings.values();
    await this.prisma.$transaction(
      KEYS.map((key) =>
        this.prisma.appSetting.upsert({
          where: { key },
          create: { key, value: String(values[key]) },
          update: { value: String(values[key]) },
        }),
      ),
    );
  }
}
