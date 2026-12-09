import {
  RECIPE_IMAGE_FULL_WIDTH,
  RECIPE_IMAGE_MAX_PIXELS,
  RECIPE_IMAGE_THUMB_SIZE,
} from "@sano/domain";
import sharp from "sharp";
import { ValidationError } from "../../application/errors";
import { formatMegapixels } from "../../presentation/format";
import { RECIPE_IMAGE_VARIANTS, type RecipeImageVariant } from "../../presentation/recipe-image";

/** Formaty, które faktycznie dekodujemy (sprawdzane po treści pliku, nie po typie z przeglądarki). */
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);
const WEBP_QUALITY = 80;

export interface ProcessedRecipeImage {
  readonly variants: readonly { variant: RecipeImageVariant; bytes: Uint8Array }[];
}

/**
 * Obróbka zdjęcia potrawy (ADR 008): obrót według EXIF, wszystkie wersje w WebP (kwadratowa
 * miniatura z wycięciem najciekawszego fragmentu oraz szerokości bez powiększania), bez metadanych
 * (sharp ich nie przepisuje, więc GPS z telefonu znika). Tylko admin: web nie ładuje tego modułu.
 *
 * Oryginał (do 50 Mpx) dekodujemy raz, od razu do wersji pełnej (1600 px) w surowych pikselach,
 * a mniejsze wersje liczymy z niej. Cztery niezależne dekodowania oryginału zajęłyby naraz kilkaset
 * MB pamięci w kontenerze admina.
 */
export async function processRecipeImage(input: Uint8Array): Promise<ProcessedRecipeImage> {
  const options = { limitInputPixels: RECIPE_IMAGE_MAX_PIXELS, failOn: "error" } as const;
  try {
    const { format } = await sharp(input, options).metadata();
    if (!format || !ACCEPTED_FORMATS.has(format)) throw unsupported();
    const { data, info } = await sharp(input, options)
      .rotate()
      .resize({ width: RECIPE_IMAGE_FULL_WIDTH, withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const raw = { raw: { width: info.width, height: info.height, channels: info.channels } };
    const variants = await Promise.all(
      RECIPE_IMAGE_VARIANTS.map(async (variant) => {
        const pipeline = sharp(data, raw);
        const resized =
          variant === "thumb"
            ? pipeline.resize(RECIPE_IMAGE_THUMB_SIZE, RECIPE_IMAGE_THUMB_SIZE, {
                fit: "cover",
                position: sharp.strategy.attention,
              })
            : pipeline.resize({ width: variant, withoutEnlargement: true });
        const bytes = await resized.webp({ quality: WEBP_QUALITY }).toBuffer();
        return { variant, bytes: new Uint8Array(bytes) };
      }),
    );
    return { variants };
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    if (error instanceof Error && /pixel limit/i.test(error.message)) {
      throw new ValidationError({
        image: `Zdjęcie ma za dużą rozdzielczość (najwyżej ${formatMegapixels(RECIPE_IMAGE_MAX_PIXELS)})`,
      });
    }
    // Zwykle uszkodzony albo nie-obrazowy plik, ale też np. brak pamięci: przyczyna w logu,
    // żeby awaria serwera nie wyglądała tylko jak zły plik.
    console.error("Nie udało się obrobić zdjęcia potrawy", error);
    throw unsupported();
  }
}

function unsupported(): ValidationError {
  return new ValidationError({ image: "Plik nie jest poprawnym zdjęciem JPEG, PNG ani WebP" });
}
