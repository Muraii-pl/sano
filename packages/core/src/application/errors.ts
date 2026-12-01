/** Zasób nie istnieje. Warstwa UI mapuje go na `notFound()`. */
export class NotFoundError extends Error {
  constructor(resource: string, id: string) {
    super(`${resource} ${id} nie istnieje`);
    this.name = "NotFoundError";
  }
}

/**
 * Konflikt z istniejącymi danymi, np. zajęta nazwa. `field` wskazuje pole formularza,
 * przy którym UI pokazuje komunikat.
 */
export class ConflictError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "ConflictError";
  }
}

/**
 * Złe dane w konkretnych polach, wykryte po walidacji zod (np. reguła domeny zależna od katalogu:
 * produkt zarchiwizowany, miara innego produktu). Klucze jak ścieżki zod: `ingredients.2.measureId`.
 */
export class ValidationError extends Error {
  constructor(readonly fieldErrors: Readonly<Record<string, string>>) {
    super("Popraw zaznaczone pola.");
    this.name = "ValidationError";
  }
}
