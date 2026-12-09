import { ZodError } from "@sano/core";
import { RECIPE_IMAGE_CACHE_CONTROL } from "@sano/core/format";
import { getWebCore } from "@sano/core/web";

/**
 * Plik zdjęcia potrawy z magazynu S3 (ADR 008). Przeglądarka nie łączy się z Garage: dostaje plik
 * stąd, a każde wgranie ma nową nazwę, więc odpowiedź nigdy się nie zmienia (cache bez końca).
 * Katalog `zdjecia` musi się zgadzać z `RECIPE_IMAGE_PATH` w `@sano/core/format`.
 * Wersję (`_192x192`, `_480w`, `_960w`) wybiera przeglądarka z `srcSet` (`recipeImageSources`).
 */
export async function GET(_request: Request, ctx: RouteContext<"/zdjecia/[plik]">) {
  const { plik } = await ctx.params;
  try {
    const image = await getWebCore().recipes.image.read.execute({ fileName: plik });
    if (image) {
      return new Response(new Uint8Array(image.bytes), {
        headers: {
          "Content-Type": image.contentType,
          "Cache-Control": RECIPE_IMAGE_CACHE_CONTROL,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  } catch (error) {
    // Nazwa za długa albo pusta (schemat use case'a): tak samo jak brak pliku.
    if (!(error instanceof ZodError)) throw error;
  }
  return new Response("Nie ma takiego zdjęcia", {
    status: 404,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
}
