/** Pozycja listy wyboru. `value` trafia do formularza (FormData), `label` widzi użytkownik. */
export interface SelectOption {
  value: string;
  label: string;
  /** Pozycja widoczna, ale niewybieralna (pomijana przy nawigacji klawiaturą). */
  disabled?: boolean;
  /**
   * Tekst, po którym szuka `Combobox` (domyślnie `label`). Np. sama nazwa produktu, gdy etykieta
   * ma dopiski („(182 kcal/100 g), szkic”), które pasowałyby do każdego wpisanego „kc” czy „100”.
   */
  searchText?: string;
}
