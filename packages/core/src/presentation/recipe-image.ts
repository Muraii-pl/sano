/**
 * Nazwy plików i adresy zdjęć potrawy. Jedno miejsce, z którego korzysta zapis (use case admina),
 * odczyt (Route Handler `/zdjecia/[plik]`) i wyświetlanie (`srcSet` w `<img>`, `recipeImageSources`).
 *
 * W bazie przy przepisie jest jeden adres: wersja pełna, np. `/zdjecia/<id>-<id wgrania>.webp`.
 * Pozostałe wersje różnią się dopiskiem rozmiaru przed rozszerzeniem:
 * - `_192x192`: kwadratowa miniatura,
 * - `_480w`, `_960w`: szerokość w proporcjach oryginału (wysokość zależy od zdjęcia, więc w nazwie
 *   jest tylko szerokość).
 * Każde wgranie dostaje nowy losowy identyfikator w nazwie, więc plik o danej nazwie nigdy się
 * nie zmienia (cache na zawsze), a sprzątanie po wgraniu (błąd zapisu, konflikt, podmiana) usuwa
 * tylko pliki tego jednego wgrania, nigdy plików, na które wskazuje przepis.
 */
import {
  RECIPE_IMAGE_FULL_WIDTH,
  RECIPE_IMAGE_THUMB_SIZE,
  RECIPE_IMAGE_WIDTHS,
  type RecipeImageWidth,
} from "@sano/domain";

/**
 * Ścieżka, pod którą obie aplikacje serwują zdjęcia. Musi się zgadzać z katalogami tras
 * `apps/web/src/app/zdjecia/[plik]` i `apps/admin/src/app/zdjecia/[plik]`: zmiana jednego
 * wymaga zmiany drugiego (i adresów zapisanych w bazie).
 */
export const RECIPE_IMAGE_PATH = "/zdjecia/";

/** Nagłówek cache plików zdjęć (zapis w magazynie i odpowiedź Route Handlera): nazwa jest jednorazowa. */
export const RECIPE_IMAGE_CACHE_CONTROL = "public, max-age=31536000, immutable";

/** Wersja zdjęcia: kwadratowa miniatura albo jedna z szerokości (ostatnia to wersja pełna). */
export type RecipeImageVariant = "thumb" | RecipeImageWidth;

/** Wszystkie wersje, w kolejności zapisu (od najmniejszej). */
export const RECIPE_IMAGE_VARIANTS: readonly RecipeImageVariant[] = [
  "thumb",
  ...RECIPE_IMAGE_WIDTHS,
];

/** Długość identyfikatora wgrania w nazwie (znaki szesnastkowe, 64 bity losowe). */
export const RECIPE_IMAGE_UPLOAD_ID_LENGTH = 16;

const EXTENSION = ".webp";
const THUMB_SUFFIX = `_${RECIPE_IMAGE_THUMB_SIZE}x${RECIPE_IMAGE_THUMB_SIZE}`;

/** `<uuid przepisu>-<id wgrania>` + opcjonalny dopisek rozmiaru + `.webp`. Nic poza tym (np. `../`). */
const FILE_NAME = new RegExp(
  `^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[0-9a-f]{${RECIPE_IMAGE_UPLOAD_ID_LENGTH}})` +
    `(${THUMB_SUFFIX}|${RECIPE_IMAGE_WIDTHS.filter((w) => w !== RECIPE_IMAGE_FULL_WIDTH)
      .map((w) => `_${w}w`)
      .join("|")})?\\.webp$`,
);

/** Nazwa bez dopisku i rozszerzenia: `<uuid przepisu>-<id wgrania>`. Wspólna dla wszystkich wersji. */
export function recipeImageBaseName(recipeId: string, uploadId: string): string {
  return `${recipeId}-${uploadId}`;
}

function suffix(variant: RecipeImageVariant): string {
  if (variant === "thumb") return THUMB_SUFFIX;
  return variant === RECIPE_IMAGE_FULL_WIDTH ? "" : `_${variant}w`;
}

/** Nazwa pliku danej wersji, np. `<base>_480w.webp`. */
export function recipeImageFileName(baseName: string, variant: RecipeImageVariant): string {
  return `${baseName}${suffix(variant)}${EXTENSION}`;
}

/** Nazwy plików wszystkich wersji jednego zdjęcia (do zapisu i usuwania). */
export function recipeImageFileNames(baseName: string): string[] {
  return RECIPE_IMAGE_VARIANTS.map((variant) => recipeImageFileName(baseName, variant));
}

/** Adres wersji pełnej, który zapisujemy przy przepisie. */
export function recipeImageUrl(baseName: string): string {
  return `${RECIPE_IMAGE_PATH}${recipeImageFileName(baseName, RECIPE_IMAGE_FULL_WIDTH)}`;
}

/**
 * Sprawdza nazwę pliku z adresu (Route Handler). Zwraca nazwę bazową albo `undefined` dla nazwy,
 * której nie tworzymy (inne rozszerzenie, nieznany rozmiar, `../`, wielkie litery).
 */
export function parseRecipeImageFileName(fileName: string): { baseName: string } | undefined {
  const baseName = FILE_NAME.exec(fileName)?.[1];
  return baseName ? { baseName } : undefined;
}

/** Nazwa bazowa z adresu zapisanego przy przepisie; `undefined` dla adresu spoza naszego schematu. */
export function recipeImageBaseNameFromUrl(imageUrl: string): string | undefined {
  if (!imageUrl.startsWith(RECIPE_IMAGE_PATH)) return undefined;
  return parseRecipeImageFileName(imageUrl.slice(RECIPE_IMAGE_PATH.length))?.baseName;
}

/**
 * Adres wybranej wersji zdjęcia. Adres spoza naszego schematu (np. wpisany ręcznie w bazie)
 * zwraca bez zmian: lepiej pokazać za duży obraz niż żaden.
 */
export function recipeImageVariantSrc(imageUrl: string, variant: RecipeImageVariant): string {
  const baseName = recipeImageBaseNameFromUrl(imageUrl);
  if (!baseName) return imageUrl;
  return `${RECIPE_IMAGE_PATH}${recipeImageFileName(baseName, variant)}`;
}

/** Źródła `<img>`: `src` (zapasowy) i `srcSet` (przeglądarka wybiera wersję do szerokości). */
export interface RecipeImageSources {
  readonly src: string;
  readonly srcSet?: string;
}

/**
 * Źródła do wyświetlenia zdjęcia (komponent `RecipePhoto` z `@sano/ui`):
 * - `thumb`: kwadratowa miniatura (64 px na ekranie, plik 192 px na ekrany do 3×),
 * - `full`: szerokości 480/960/1600 w `srcSet`; `src` to 960 dla przeglądarek bez `srcSet`.
 * Adres spoza naszego schematu (np. wpisany ręcznie) idzie bez wersji, jak jest.
 */
export function recipeImageSources(imageUrl: string, kind: "thumb" | "full"): RecipeImageSources {
  if (!recipeImageBaseNameFromUrl(imageUrl)) return { src: imageUrl };
  if (kind === "thumb") return { src: recipeImageVariantSrc(imageUrl, "thumb") };
  return {
    src: recipeImageVariantSrc(imageUrl, 960),
    srcSet: RECIPE_IMAGE_WIDTHS.map(
      (width) => `${recipeImageVariantSrc(imageUrl, width)} ${width}w`,
    ).join(", "),
  };
}
