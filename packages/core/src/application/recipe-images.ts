/**
 * Porty magazynu zdjęć potraw (ADR 008). Leżą wprost w `application/`, bo implementuje je
 * infrastruktura (Sheriff: infrastructure widzi tylko wspólne pliki `application/`).
 * Nazwy plików i wersje (miniatura, szerokości) są szczegółem implementacji: use case dostaje
 * gotowy adres wersji pełnej, który zapisuje przy przepisie.
 */

/** Zapisany plik jednej wersji zdjęcia. */
export interface StoredRecipeImage {
  readonly bytes: Uint8Array;
  readonly contentType: string;
}

/** Odczyt (web i admin). */
export interface RecipeImageReader {
  /** Plik o podanej nazwie, np. `<base>_480w.webp`; `null` dla braku i nazwy spoza schematu. */
  read(fileName: string): Promise<StoredRecipeImage | null>;
}

/** Odczyt i zapis (tylko admin: obróbka zdjęcia i klucz z prawem zapisu). */
export interface RecipeImageStore extends RecipeImageReader {
  /**
   * Obrabia zdjęcie (wszystkie wersje), zapisuje je i zwraca adres wersji pełnej. Plik, który nie
   * jest obsługiwanym obrazem, kończy się `ValidationError` z błędem pola `image`.
   */
  save(recipeId: string, image: Uint8Array): Promise<string>;
  /** Usuwa wszystkie wersje zdjęcia o tym adresie. Adres spoza schematu pomija (nic nie usuwa). */
  remove(imageUrl: string): Promise<void>;
}
