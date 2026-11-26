import type { RecipeGroupId } from "../shared/ids";

/** Grupa przepisów, np. „Desery i przekąski”. Lista grup do zdefiniowania. */
export interface RecipeGroup {
  readonly id: RecipeGroupId;
  readonly name: string;
}
