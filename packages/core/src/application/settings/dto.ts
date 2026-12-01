/** Ustawienia aplikacji dla admina. */
export interface AppSettingsDto {
  productKcalTolerancePercent: number;
  /** Próg ostrzeżenia kcal zamiennika w przepisie. */
  substituteKcalTolerancePercent: number;
}
