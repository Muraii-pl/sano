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
export { SkipLink, MAIN_CONTENT_ID } from "./skip-link";
export { TrashIcon, WarningIcon } from "./icons";

/** Kolor paska przeglądarki / PWA: zgodny z tłem strony (token `--color-paper`). */
export const THEME_COLOR = "#fbfcfd";
