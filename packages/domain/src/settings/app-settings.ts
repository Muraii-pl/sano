import { invariant } from "../shared/domain-error";

/** Ustawienia aplikacji edytowane w panelu admina. Każde ma wartość domyślną tutaj, w kodzie. */
export interface AppSettingsValues {
  /** Próg ostrzeżenia „kcal nie zgadzają się z makro” w formularzu produktu, w procentach (0–100). */
  readonly productKcalTolerancePercent: number;
  /** Próg ostrzeżenia „zamiennik ma inną kaloryczność niż składnik” w przepisie, w procentach (0–100). */
  readonly substituteKcalTolerancePercent: number;
}

export const DEFAULT_APP_SETTINGS: AppSettingsValues = {
  productKcalTolerancePercent: 15,
  substituteKcalTolerancePercent: 10,
};

export class AppSettings implements AppSettingsValues {
  private constructor(
    readonly productKcalTolerancePercent: number,
    readonly substituteKcalTolerancePercent: number,
  ) {}

  static of(values: AppSettingsValues): AppSettings {
    assertPercent(values.productKcalTolerancePercent, "Próg tolerancji kcal produktu");
    assertPercent(values.substituteKcalTolerancePercent, "Próg tolerancji kcal zamiennika");
    return new AppSettings(
      values.productKcalTolerancePercent,
      values.substituteKcalTolerancePercent,
    );
  }

  static defaults(): AppSettings {
    return AppSettings.of(DEFAULT_APP_SETTINGS);
  }

  /** Próg jako ułamek dla `checkKcalConsistency` (15% → 0,15). */
  get productKcalTolerance(): number {
    return this.productKcalTolerancePercent / 100;
  }

  /** Próg jako ułamek dla `checkSubstituteKcal` (10% → 0,1). */
  get substituteKcalTolerance(): number {
    return this.substituteKcalTolerancePercent / 100;
  }

  with(changes: Partial<AppSettingsValues>): AppSettings {
    return AppSettings.of({ ...this.values(), ...changes });
  }

  values(): AppSettingsValues {
    return {
      productKcalTolerancePercent: this.productKcalTolerancePercent,
      substituteKcalTolerancePercent: this.substituteKcalTolerancePercent,
    };
  }
}

function assertPercent(percent: number, label: string): void {
  invariant(
    Number.isInteger(percent) && percent >= 0 && percent <= 100,
    `${label} musi być liczbą całkowitą od 0 do 100%`,
  );
}
