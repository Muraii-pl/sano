// Komponenty bez stanu i hooków: działają w Server Components i w komponentach klienckich.
export {
  Button,
  buttonStyles,
  type ButtonProps,
  type ButtonVariant,
  type ButtonSize,
} from "./button";
export {
  NotebookHeader,
  pageWidthClass,
  type NotebookHeaderProps,
  type PageWidth,
} from "./notebook-header";
export { MarginList, type MarginListProps } from "./margin-list";
export {
  RecipePhoto,
  PlateIllustration,
  type RecipePhotoProps,
  type RecipePhotoSource,
} from "./recipe-photo";
export { SkipLink, MAIN_CONTENT_ID } from "./skip-link";
export {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CartIcon,
  CheckIcon,
  ChevronDownIcon,
  SkipIcon,
  SwapIcon,
  TrashIcon,
  UserIcon,
  WarningIcon,
} from "./icons";
// Formularze (bez stanu): stan wyniku akcji i pola z etykietą i błędem. Hooki: `@sano/ui/form-hooks`.
export { IDLE, fieldError, stateTime, type FormState } from "./forms/form-state";
export { TextField } from "./forms/text-field";

/** Kolor paska przeglądarki / PWA: zgodny z tłem strony (token `--color-paper`). */
export const THEME_COLOR = "#fbfcfd";
