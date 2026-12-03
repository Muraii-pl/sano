/** Pozycja listy wyboru. `value` trafia do formularza (FormData), `label` widzi użytkownik. */
export interface SelectOption {
  value: string;
  label: string;
  /** Pozycja widoczna, ale niewybieralna (pomijana przy nawigacji klawiaturą). */
  disabled?: boolean;
}
