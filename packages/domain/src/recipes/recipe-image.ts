/**
 * Zdjęcie potrawy: reguły pliku, który admin wgrywa, i rozdzielczości, w jakich je przechowujemy.
 * Obróbka (sharp) i nazwy plików są w `packages/core`; tu tylko wartości, z których korzystają
 * walidacja, zapis i wyświetlanie, żeby nie rozjechały się między nimi.
 */
import { invariant } from "../shared/domain-error";

/** Największy plik, jaki admin może wgrać (zdjęcie z telefonu bez zmniejszania). */
export const RECIPE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Największa liczba pikseli wejścia (ochrona przed plikiem, który po zdekodowaniu zajmie GB). */
export const RECIPE_IMAGE_MAX_PIXELS = 50_000_000;

/** Formaty wejściowe. HEIC nie: biblioteka obróbki go nie dekoduje. */
export const RECIPE_IMAGE_INPUT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type RecipeImageInputType = (typeof RECIPE_IMAGE_INPUT_TYPES)[number];

/** Bok kwadratowej miniatury (64 px na listach, ekrany do 3×). */
export const RECIPE_IMAGE_THUMB_SIZE = 192;

/**
 * Szerokości wariantów w proporcjach oryginału, od najmniejszej (zdjęcie węższe nie jest
 * powiększane). Ostatnia to wersja pełna: jej adres zapisujemy przy przepisie, a pozostałe różnią
 * się tylko dopiskiem w nazwie.
 */
export const RECIPE_IMAGE_WIDTHS = [480, 960, 1600] as const;
export type RecipeImageWidth = (typeof RECIPE_IMAGE_WIDTHS)[number];

/** Szerokość wersji pełnej. */
export const RECIPE_IMAGE_FULL_WIDTH: RecipeImageWidth = 1600;

export function isRecipeImageInputType(type: string): type is RecipeImageInputType {
  return (RECIPE_IMAGE_INPUT_TYPES as readonly string[]).includes(type);
}

/** Najdłuższy adres zdjęcia (kolumna bez limitu, ale adres to krótka ścieżka do pliku). */
const RECIPE_IMAGE_URL_MAX_LENGTH = 500;

/** Adres zdjęcia przy przepisie (`Recipe.create`, `changeImage`): niepusty, przycięty, krótki. */
export function validImageUrl(imageUrl: string | undefined): string | undefined {
  if (imageUrl === undefined) return undefined;
  const trimmed = imageUrl.trim();
  invariant(trimmed.length > 0, "Adres zdjęcia nie może być pusty");
  invariant(
    trimmed.length <= RECIPE_IMAGE_URL_MAX_LENGTH,
    `Adres zdjęcia może mieć najwyżej ${RECIPE_IMAGE_URL_MAX_LENGTH} znaków`,
  );
  return trimmed;
}
