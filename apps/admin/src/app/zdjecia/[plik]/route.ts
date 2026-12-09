import { ZodError } from "@sano/core";
import { RECIPE_IMAGE_CACHE_CONTROL } from "@sano/core/format";
import { getAdminCore } from "@sano/core/admin";

/**
 * Plik zdjęcia potrawy z magazynu S3 (ADR 008). Przeglądarka nie łączy się z Garage: dostaje plik
 * stąd, a każde wgranie ma nową nazwę, więc odpowiedź nigdy się nie zmienia (cache bez końca).
 * Katalog `zdjecia` musi się zgadzać z `RECIPE_IMAGE_PATH` w `@sano/core/format`.
 * W panelu: podgląd zdjęcia w formularzu i miniatura w tabeli przepisów (także szkice).
 */
export async function GET(_request: Request, ctx: RouteContext<"/zdjecia/[plik]">) {
  const { plik } = await ctx.params;
  try {
    const image = await getAdminCore().recipes.image.read.execute({ fileName: plik });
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
