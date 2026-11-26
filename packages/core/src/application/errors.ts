/** Zasób nie istnieje. Warstwa UI mapuje go na `notFound()`. */
export class NotFoundError extends Error {
  constructor(resource: string, id: string) {
    super(`${resource} ${id} nie istnieje`);
    this.name = "NotFoundError";
  }
}
