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
