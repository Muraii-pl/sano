import { invariant } from "../shared/domain-error";

/** Ustawienia aplikacji edytowane w panelu admina. Każde ma wartość domyślną tutaj, w kodzie. */
export interface AppSettingsValues {
  /** Próg ostrzeżenia „kcal nie zgadzają się z makro” w formularzu produktu, w procentach (0–100). */
  readonly productKcalTolerancePercent: number;
}

export const DEFAULT_APP_SETTINGS: AppSettingsValues = {
  productKcalTolerancePercent: 15,
};

export class AppSettings implements AppSettingsValues {
  private constructor(readonly productKcalTolerancePercent: number) {}

  static of(values: AppSettingsValues): AppSettings {
    const percent = values.productKcalTolerancePercent;
    invariant(
      Number.isInteger(percent) && percent >= 0 && percent <= 100,
      "Próg tolerancji kcal musi być liczbą całkowitą od 0 do 100%",
    );
    return new AppSettings(percent);
  }

  static defaults(): AppSettings {
    return AppSettings.of(DEFAULT_APP_SETTINGS);
  }

  /** Próg jako ułamek dla `checkKcalConsistency` (15% → 0,15). */
  get productKcalTolerance(): number {
    return this.productKcalTolerancePercent / 100;
  }

  with(changes: Partial<AppSettingsValues>): AppSettings {
    return AppSettings.of({ ...this.values(), ...changes });
  }

  values(): AppSettingsValues {
    return { productKcalTolerancePercent: this.productKcalTolerancePercent };
  }
}
